import { NextResponse } from "next/server";
import { fetchEscrow, verifierKeypair } from "@/lib/server/solana";
import { db } from "@/lib/server/supabase";
import { scrape } from "@/lib/server/firecrawl";
import { prescan } from "@/lib/server/injection";
import { reviewSubmission } from "@/lib/server/llm";
import { hashJson, hexToBytes, sha256Hex } from "@/lib/hash";
import { errMessage, fail, parsePubkey } from "@/lib/server/http";
import type { Criteria, Report } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300; // free models can be slow; each LLM try is capped at 45s

// Student submits a URL → scrape → AI review → hash → attest on-chain.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const key = parsePubkey(body?.escrow);
    const submitter = parsePubkey(body?.address);
    const url = String(body?.url ?? "").trim();
    if (!key || !submitter) return fail(400, "Bad request");
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return fail(400, "That isn't a valid URL");
    }
    if (!/^https?:$/.test(parsedUrl.protocol)) return fail(400, "Only http(s) URLs");

    const found = await fetchEscrow(key.toBase58());
    if (!found) return fail(404, "Escrow not found");
    const { view, program } = found;
    const now = Math.floor(Date.now() / 1000);
    if (view.status !== "funded") return fail(409, `Escrow is ${view.status}, not open for review`);
    if (now >= view.deadline) return fail(409, "The deadline has passed");
    if (submitter.toBase58() !== view.freelancer) return fail(403, "Only the student named on this escrow can submit");
    const verifier = verifierKeypair();
    if (verifier.publicKey.toBase58() !== view.verifier) return fail(500, "Server verifier key doesn't match this escrow");

    const meta = await db().from("escrows").select("criteria").eq("escrow_pda", view.address).maybeSingle();
    const criteria = (meta.data as { criteria: Criteria } | null)?.criteria;
    if (!criteria) return fail(404, "Escrow criteria not published");

    const page = await scrape(parsedUrl.toString());
    const evidenceHash = await sha256Hex(`${parsedUrl.toString()}\n${page.markdown}`);

    // Same page content as a previous review → reuse that report (stable verdicts, no extra LLM cost).
    const cached = await db()
      .from("submissions")
      .select("report")
      .eq("escrow_pda", view.address)
      .eq("evidence_hash", evidenceHash)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const findings = [...new Set([...prescan(page.markdown), ...prescan(page.rawHtml)])];
    const cachedReport = (cached.data as { report: Report } | null)?.report;
    let report: Report;
    if (cachedReport?.evidence_markdown === page.markdown && findings.every((finding) => cachedReport.injection.prescan.includes(finding)) &&
        findings.length === cachedReport.injection.prescan.length) {
      report = cachedReport;
    } else {
      const review = await reviewSubmission({ criteria, url: parsedUrl.toString(), markdown: page.markdown, prescanFindings: findings });
      const injection = review.injection_detected || findings.length > 0;
      report = {
        version: 1,
        url: parsedUrl.toString(),
        model: review.model,
        reviewed_at: new Date().toISOString(),
        evidence_markdown: page.markdown,
        criteria: review.criteria,
        injection: { detected: injection, prescan: findings, notes: review.injection_notes },
        // Server rule, not the model's: every criterion passes AND no injection attempt.
        passed: !injection && review.criteria.length > 0 && review.criteria.every((c) => c.passed),
        summary: review.summary,
      };
    }
    const reportHash = await hashJson(report);

    const sig = await program.methods
      .attest(hexToBytes(evidenceHash), hexToBytes(reportHash), report.passed)
      .accountsPartial({ verifier: verifier.publicKey, escrow: key })
      .rpc();

    const { error } = await db().from("submissions").insert({
      escrow_pda: view.address,
      url: parsedUrl.toString(),
      evidence_hash: evidenceHash,
      report,
      report_hash: reportHash,
      passed: report.passed,
      injection_detected: report.injection.detected,
      attest_sig: sig,
    } as never);
    if (error) return fail(500, `Attested on-chain (${sig}) but failed to save report: ${error.message}`);

    return NextResponse.json({ passed: report.passed, signature: sig, report, reportHash });
  } catch (e) {
    return fail(500, errMessage(e));
  }
}
