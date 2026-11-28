import { NextResponse } from "next/server";
import { fetchEscrow } from "@/lib/server/solana";
import { db } from "@/lib/server/supabase";
import { errMessage, fail, parsePubkey } from "@/lib/server/http";
import type { EscrowView } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public read: on-chain state (source of truth for money) + published criteria + AI reports.
export async function GET(_req: Request, { params }: { params: Promise<{ pda: string }> }) {
  try {
    const { pda } = await params;
    if (!parsePubkey(pda)) return fail(400, "Bad escrow address");
    const found = await fetchEscrow(pda);
    if (!found) return fail(404, "Escrow not found");
    const [meta, subs] = await Promise.all([
      db().from("escrows").select("title, criteria").eq("escrow_pda", pda).maybeSingle(),
      db()
        .from("submissions")
        .select("id, url, evidence_hash, report, report_hash, passed, injection_detected, attest_sig, created_at")
        .eq("escrow_pda", pda)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    const view: EscrowView = {
      onchain: found.view,
      meta: (meta.data as EscrowView["meta"]) ?? null,
      submissions: (subs.data as EscrowView["submissions"]) ?? [],
    };
    return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(500, errMessage(e));
  }
}
