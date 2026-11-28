"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { Timeline } from "@/components/Timeline";
import { Checklist } from "@/components/Checklist";
import { useClientProgram, useEscrow, useNow } from "@/lib/hooks";
import { vaultOf } from "@/lib/program";
import { hashJson } from "@/lib/hash";
import { explorerAddr, explorerTx, fmtUsdc, short } from "@/lib/config";
import type { EscrowStatus } from "@/lib/types";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

const STATUS_PILL: Record<EscrowStatus, [string, string]> = {
  funded: ["pill-accent", "Funded · awaiting work"],
  approved: ["pill-good", "AI approved · dispute window"],
  disputed: ["pill-bad", "Disputed"],
  released: ["pill-good", "Paid"],
  refunded: ["pill-warn", "Refunded"],
};

export default function EscrowPage({ params }: { params: { pda: string } }) {
  const { data, error, reload } = useEscrow(params.pda);
  const { publicKey } = useWallet();
  const program = useClientProgram();
  const now = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [lastSig, setLastSig] = useState<string | null>(null);
  const [hashes, setHashes] = useState<{ criteria: boolean | null; report: boolean | null }>({ criteria: null, report: null });
  const [copied, setCopied] = useState(false);
  const releasing = useRef(false);

  const onchain = data?.onchain;
  const latest = data?.submissions[0] ?? null;
  const me = publicKey?.toBase58();
  const isClient = !!me && me === onchain?.client;
  const isArbiter = !!me && me === onchain?.arbiter;
  const remaining = onchain ? onchain.releaseAt - now : 0;

  // Recompute both hashes in the browser and compare with what the program stored.
  useEffect(() => {
    if (!data) return;
    let stop = false;
    void (async () => {
      const criteria = data.meta ? (await hashJson(data.meta.criteria)) === data.onchain.criteriaHash : null;
      const report = latest ? (await hashJson(latest.report)) === data.onchain.reportHash : null;
      if (!stop) setHashes({ criteria, report });
    })();
    return () => {
      stop = true;
    };
  }, [data, latest]);

  // When the window closes undisputed, crank the payout (anyone may; the program enforces the rules).
  useEffect(() => {
    if (!onchain || onchain.status !== "approved" || remaining > 0 || releasing.current) return;
    releasing.current = true;
    const attempt = async (tries: number) => {
      const res = await fetch("/api/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escrow: params.pda }),
      });
      if (res.ok) {
        const json = await res.json();
        setLastSig(json.signature);
        await reload();
      } else if (res.status === 425 && tries > 0) {
        setTimeout(() => void attempt(tries - 1), 3000);
        return;
      } else {
        const json = await res.json().catch(() => ({}));
        setActionErr(json.error ?? "Release failed");
      }
      releasing.current = false;
    };
    void attempt(5);
  }, [onchain, remaining, params.pda, reload]);

  async function run(label: string, fn: () => Promise<string>) {
    setBusy(label);
    setActionErr(null);
    try {
      setLastSig(await fn());
      await reload();
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const accounts = () => {
    const escrow = new PublicKey(params.pda);
    const mint = new PublicKey(onchain!.mint);
    const client = new PublicKey(onchain!.client);
    const freelancer = new PublicKey(onchain!.freelancer);
    return {
      escrow,
      mint,
      client,
      freelancer,
      vault: vaultOf(mint, escrow),
      clientToken: getAssociatedTokenAddressSync(mint, client),
      freelancerToken: getAssociatedTokenAddressSync(mint, freelancer),
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    };
  };

  const dispute = () =>
    run("dispute", () => {
      const a = accounts();
      return program!.methods.dispute().accountsPartial({ client: a.client, escrow: a.escrow }).rpc();
    });

  const resolve = (payFreelancer: boolean) =>
    run(payFreelancer ? "pay" : "return", () => {
      const a = accounts();
      return program!.methods
        .resolve(payFreelancer)
        .accountsPartial({ arbiter: publicKey!, ...a })
        .rpc();
    });

  const refund = () =>
    run("refund", () => {
      const a = accounts();
      return program!.methods
        .refund()
        .accountsPartial({
          client: a.client,
          escrow: a.escrow,
          mint: a.mint,
          vault: a.vault,
          clientToken: a.clientToken,
          tokenProgram: a.tokenProgram,
          associatedTokenProgram: a.associatedTokenProgram,
          systemProgram: a.systemProgram,
        })
        .rpc();
    });

  async function playVerdict() {
    setBusy("speak");
    setActionErr(null);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escrow: params.pda }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Voice failed");
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : "Voice failed");
    } finally {
      setBusy(null);
    }
  }

  if (error && !data) {
    return (
      <main style={{ paddingTop: 20 }}>
        <div className="note note-bad">{error}</div>
      </main>
    );
  }
  if (!data || !onchain) {
    return (
      <main style={{ paddingTop: 40 }} className="muted">
        <span className="spinner" /> Loading escrow from Solana…
      </main>
    );
  }

  const [pillCls, pillText] = STATUS_PILL[onchain.status];
  const submitLink = typeof window !== "undefined" ? `${window.location.origin}/e/${params.pda}/submit` : "";

  return (
    <main className="stack" style={{ gap: 20, paddingTop: 20 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className={`pill ${pillCls}`}>{pillText}</span>
        <WalletMultiButton />
      </div>

      <section>
        <h1 style={{ fontSize: 34 }}>{data.meta?.title ?? "Escrow"}</h1>
        <div className="row" style={{ marginTop: 8 }}>
          <div className="big">{fmtUsdc(onchain.amount)}</div>
          <span className="muted">USDC locked by the program</span>
        </div>
      </section>

      <section className="card">
        <Timeline status={onchain.status} attempts={onchain.attempts} />
      </section>

      {onchain.status === "approved" && (
        <section className="card row" style={{ justifyContent: "space-between" }}>
          <div>
            <h3>{remaining > 0 ? "Dispute window open" : "Releasing payment…"}</h3>
            <p className="small muted">
              The AI approved this work. The client can stop it before the window closes; otherwise the program pays the student.
            </p>
          </div>
          <div className="big" style={{ minWidth: 120, textAlign: "right" }}>
            {remaining > 0 ? fmtCountdown(remaining) : <span className="spinner" />}
          </div>
          {isClient && remaining > 0 && (
            <button className="btn btn-danger" disabled={!!busy || !program} onClick={dispute}>
              {busy === "dispute" ? <><span className="spinner" /> Disputing…</> : "Dispute this verdict"}
            </button>
          )}
        </section>
      )}

      {onchain.status === "disputed" && (
        <section className="card stack">
          <h3>Disputed</h3>
          <p className="small muted">
            Funds stay locked. Only the arbiter ({short(onchain.arbiter)}) can settle: pay the student or return the money to the client.
          </p>
          {isArbiter && (
            <div className="row">
              <button className="btn btn-primary" disabled={!!busy || !program} onClick={() => resolve(true)}>
                {busy === "pay" ? <><span className="spinner" /> Paying…</> : "Pay the student"}
              </button>
              <button className="btn" disabled={!!busy || !program} onClick={() => resolve(false)}>
                {busy === "return" ? <><span className="spinner" /> Returning…</> : "Return to client"}
              </button>
            </div>
          )}
        </section>
      )}

      {onchain.status === "released" && (
        <div className="note note-good">
          Paid. {fmtUsdc(onchain.amount)} USDC went to the student&apos;s wallet{" "}
          <a href={explorerAddr(onchain.freelancer)} target="_blank" rel="noreferrer">{short(onchain.freelancer)} ↗</a>
        </div>
      )}

      {onchain.status === "funded" && (
        <section className="card stack">
          <h3>Waiting for the student</h3>
          <p className="small muted">Send this link to the student. They sign in with email and submit their delivered page.</p>
          <div className="row">
            <span className="mono" style={{ flex: 1 }}>{submitLink}</span>
            <button
              className="btn"
              onClick={() => {
                void navigator.clipboard.writeText(submitLink);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <Link className="btn" href={`/e/${params.pda}/submit`}>Open</Link>
          </div>
          {isClient && now >= onchain.deadline && (
            <button className="btn" disabled={!!busy || !program} onClick={refund}>
              {busy === "refund" ? <><span className="spinner" /> Refunding…</> : "Deadline passed: refund me"}
            </button>
          )}
        </section>
      )}

      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>AI review</h2>
          <div className="row">
            {latest && (
              <span className={`pill ${latest.report.passed ? "pill-good" : "pill-bad"}`}>
                {latest.report.passed ? "Passed" : "Not passed"} · attempt {onchain.attempts}
              </span>
            )}
            {latest && (
              <button className="btn" disabled={!!busy} onClick={playVerdict}>
                {busy === "speak" ? <><span className="spinner" /> Speaking…</> : "▶ Hear verdict"}
              </button>
            )}
          </div>
        </div>
        {latest ? (
          <>
            <p className="muted">{latest.report.summary}</p>
            <div className="small muted">
              Reviewed{" "}
              <a href={latest.url} target="_blank" rel="noreferrer">{latest.url}</a> via Firecrawl · {latest.report.model}
            </div>
          </>
        ) : (
          <p className="small muted">No submission yet.</p>
        )}
        <Checklist criteria={data.meta?.criteria ?? null} report={latest?.report ?? null} />
      </section>

      <section className="card stack">
        <h2>Proof</h2>
        <p className="small muted">
          The program stores hashes of the criteria and the AI report. Your browser just recomputed them from the published data.
        </p>
        <HashRow label="Criteria hash" hash={onchain.criteriaHash} ok={hashes.criteria} />
        <HashRow label="AI report hash" hash={latest ? onchain.reportHash : null} ok={hashes.report} />
        <div className="grid2 small">
          <Party label="Client" addr={onchain.client} />
          <Party label="Student" addr={onchain.freelancer} />
          <Party label="AI verifier" addr={onchain.verifier} />
          <Party label="Arbiter" addr={onchain.arbiter} />
        </div>
        <div className="row small">
          <a href={explorerAddr(params.pda)} target="_blank" rel="noreferrer">Escrow account ↗</a>
          {latest?.attest_sig && (
            <a href={explorerTx(latest.attest_sig)} target="_blank" rel="noreferrer">Verdict transaction ↗</a>
          )}
          {lastSig && (
            <a href={explorerTx(lastSig)} target="_blank" rel="noreferrer">Latest transaction ↗</a>
          )}
        </div>
      </section>

      {data.submissions.length > 1 && (
        <section className="card stack">
          <h3>Earlier attempts</h3>
          {data.submissions.slice(1).map((s) => (
            <div key={s.id} className="row small" style={{ justifyContent: "space-between" }}>
              <span className="mono">{s.url}</span>
              <span className={s.passed ? "pill pill-good" : "pill pill-bad"}>
                {s.injection_detected ? "Manipulation flagged" : s.passed ? "Passed" : "Not passed"}
              </span>
              {s.attest_sig && (
                <a href={explorerTx(s.attest_sig)} target="_blank" rel="noreferrer">tx ↗</a>
              )}
            </div>
          ))}
        </section>
      )}

      {actionErr && <div className="note note-bad">{actionErr}</div>}
    </main>
  );
}

function fmtCountdown(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function HashRow({ label, hash, ok }: { label: string; hash: string | null; ok: boolean | null }) {
  return (
    <div className="row" style={{ justifyContent: "space-between" }}>
      <div>
        <div className="small muted">{label}</div>
        <div className="mono">{hash ?? "—"}</div>
      </div>
      {hash && ok !== null && (
        <span className={`pill ${ok ? "pill-good" : "pill-bad"}`}>{ok ? "✓ matches on-chain" : "✗ mismatch"}</span>
      )}
    </div>
  );
}

function Party({ label, addr }: { label: string; addr: string }) {
  return (
    <div>
      <div className="muted">{label}</div>
      <a className="mono" href={explorerAddr(addr)} target="_blank" rel="noreferrer">{short(addr)} ↗</a>
    </div>
  );
}
