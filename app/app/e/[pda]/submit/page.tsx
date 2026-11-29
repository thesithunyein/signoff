"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { StudentLogin } from "@/components/StudentLogin";
import { usePollar } from "@/lib/pollar";
import { useEscrow } from "@/lib/hooks";
import { fmtUsdc } from "@/lib/config";

export default function SubmitPage() {
  const { pda } = useParams<{ pda: string }>();
  const router = useRouter();
  const { address } = usePollar();
  const { data, error } = useEscrow(pda, 10000);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isPayee = !!address && data?.onchain.freelancer === address;

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escrow: pda, url: url.trim(), address }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        throw new Error(json?.error ?? "The review took too long or the server failed. Please submit again.");
      }
      router.push(`/e/${pda}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="stack" style={{ gap: 20, paddingTop: 20 }}>
      <Link href={`/e/${pda}`} className="small muted">← Back to escrow</Link>
      <h1 style={{ fontSize: 34 }}>{data?.meta?.title ?? "Submit your work"}</h1>
      {error && <div className="note note-bad">{error}</div>}
      {data && (
        <p className="muted">
          {fmtUsdc(data.onchain.amount)} USDC is locked for this job. Submit the link to your delivered page and the AI reviewer
          checks it against {data.meta?.criteria.items.length ?? 0} criteria.
        </p>
      )}

      <section className="card">
        <StudentLogin />
      </section>

      {address && data && !isPayee && (
        <div className="note note-warn">This escrow pays a different wallet. Sign in with the email you shared with the client.</div>
      )}

      {isPayee && data?.onchain.status === "funded" && (
        <section className="card stack">
          <label>Link to your delivered work</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://my-cafe-site.vercel.app" />
          <button className="btn btn-primary" disabled={busy || !/^https?:\/\//.test(url.trim())} onClick={submit}>
            {busy ? <><span className="spinner" /> Scraping with Firecrawl → AI review → writing verdict on-chain…</> : "Submit for review"}
          </button>
          {err && <div className="note note-bad">{err}</div>}
        </section>
      )}
      {isPayee && data && data.onchain.status !== "funded" && (
        <div className="note">This escrow is {data.onchain.status}. <Link href={`/e/${pda}`}>See status →</Link></div>
      )}
    </main>
  );
}
