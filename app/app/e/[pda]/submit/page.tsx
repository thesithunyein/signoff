"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { StudentLogin } from "@/components/StudentLogin";
import { usePollar } from "@/lib/pollar";
import { useEscrow } from "@/lib/hooks";
import { fmtUsdc, short } from "@/lib/config";

export default function SubmitPage() {
  const { pda } = useParams<{ pda: string }>();
  const router = useRouter();
  const { address } = usePollar();
  const { data, error } = useEscrow(pda, 10000);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const stage = elapsed < 8 ? "Reading your page with Firecrawl" : elapsed < 60 ? "AI is checking each criterion" : "Still reviewing, free models can be slow";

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

      {data?.meta?.criteria.items.length ? (
        <section className="card stack">
          <h3>What the reviewer checks</h3>
          <ol className="small" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
            {data.meta.criteria.items.map((c, i) => <li key={i}>{c}</li>)}
          </ol>
          <p className="small muted">Every item needs visible proof on the page. Hidden text aimed at the AI makes the submission fail.</p>
        </section>
      ) : null}

      <section className="card stack">
        <h3>1 · Sign in</h3>
        <StudentLogin />
      </section>

      {address && data && !isPayee && (
        <div className="note note-warn">
          This job pays wallet <span className="mono">{short(data.onchain.freelancer)}</span>, but you are signed in as{" "}
          <span className="mono">{short(address)}</span>. Sign out and use the email that created that wallet. Each email has its own wallet.
        </div>
      )}

      {isPayee && data?.onchain.status === "funded" && (
        <section className="card stack">
          <h3>2 · Submit your work</h3>
          <label>Public link to your delivered page</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://my-cafe-site.vercel.app" />
          <button className="btn btn-primary" disabled={busy || !/^https?:\/\//.test(url.trim())} onClick={submit}>
            {busy ? <><span className="spinner" /> {stage}… {elapsed}s</> : "Submit for review"}
          </button>
          <p className="small muted">A review usually takes 20 to 90 seconds. Keep this tab open; the verdict is written on-chain when it finishes.</p>
          {err && <div className="note note-bad">{err}</div>}
        </section>
      )}
      {isPayee && data && data.onchain.status !== "funded" && (
        <div className="note">This escrow is {data.onchain.status}. <Link href={`/e/${pda}`}>See status →</Link></div>
      )}
    </main>
  );
}
