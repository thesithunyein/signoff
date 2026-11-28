"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { VoiceBrief } from "@/components/VoiceBrief";
import { useClientProgram } from "@/lib/hooks";
import { escrowPda, vaultOf } from "@/lib/program";
import { hashJson, hexToBytes } from "@/lib/hash";
import { arbiterKeyOr, explorerTx, usdcMint, verifierKey, USDC_DECIMALS } from "@/lib/config";
import type { Criteria } from "@/lib/types";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

export default function CreatePage() {
  const router = useRouter();
  const { publicKey } = useWallet();
  const program = useClientProgram();
  const [criteria, setCriteria] = useState<Criteria | null>(null);
  const [student, setStudent] = useState("");
  const [amount, setAmount] = useState("25");
  const [hours, setHours] = useState("72");
  const [windowSecs, setWindowSecs] = useState("30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sig, setSig] = useState<string | null>(null);

  function editItem(i: number, v: string) {
    if (!criteria) return;
    const items = [...criteria.items];
    items[i] = v;
    setCriteria({ ...criteria, items });
  }

  async function lock() {
    if (!program || !publicKey || !criteria) return;
    setBusy(true);
    setError(null);
    try {
      let freelancer: PublicKey;
      try {
        freelancer = new PublicKey(student.trim());
      } catch {
        throw new Error("Student wallet address is not valid");
      }
      const clean: Criteria = { title: criteria.title.trim(), items: criteria.items.map((s) => s.trim()).filter(Boolean) };
      if (clean.items.length === 0) throw new Error("Add at least one criterion");
      const base = Math.round(Number(amount) * 10 ** USDC_DECIMALS);
      if (!Number.isFinite(base) || base <= 0) throw new Error("Amount must be positive");

      const criteriaHash = await hashJson(clean);
      const id = BigInt(Date.now());
      const escrow = escrowPda(publicKey, id);
      const mint = usdcMint();
      const now = Math.floor(Date.now() / 1000);

      const signature = await program.methods
        .createEscrow(
          new BN(id.toString()),
          new BN(base),
          hexToBytes(criteriaHash),
          new BN(now + Math.round(Number(hours) * 3600)),
          new BN(Math.max(1, Math.round(Number(windowSecs))))
        )
        .accountsPartial({
          client: publicKey,
          freelancer,
          verifier: verifierKey(),
          arbiter: arbiterKeyOr(publicKey),
          mint,
          clientToken: getAssociatedTokenAddressSync(mint, publicKey),
          escrow,
          vault: vaultOf(mint, escrow),
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      setSig(signature);

      const res = await fetch("/api/escrows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escrow: escrow.toBase58(), criteria: clean }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to publish criteria");
      router.push(`/e/${escrow.toBase58()}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="stack" style={{ gap: 20, paddingTop: 20 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ fontSize: 34 }}>Hire a student</h1>
        <WalletMultiButton />
      </div>

      <section className="card stack">
        <h2>1 · What do you need?</h2>
        <VoiceBrief onCriteria={(c) => setCriteria(c)} />
      </section>

      {criteria && (
        <section className="card stack">
          <h2>2 · Acceptance criteria</h2>
          <p className="small muted">These get hashed into the escrow. The AI reviewer checks the delivered page against exactly these.</p>
          <div>
            <label>Job title</label>
            <input value={criteria.title} onChange={(e) => setCriteria({ ...criteria, title: e.target.value })} />
          </div>
          {criteria.items.map((item, i) => (
            <div key={i}>
              <label>Criterion {i + 1}</label>
              <input value={item} onChange={(e) => editItem(i, e.target.value)} />
            </div>
          ))}
        </section>
      )}

      {criteria && (
        <section className="card stack">
          <h2>3 · Lock the payment</h2>
          <div>
            <label>Student&apos;s Solana address (from their Signoff student page)</label>
            <input className="mono" value={student} onChange={(e) => setStudent(e.target.value)} placeholder="Student wallet address" />
          </div>
          <div className="grid3">
            <div>
              <label>Amount (USDC)</label>
              <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label>Deadline (hours)</label>
              <input type="number" min="1" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
            <div>
              <label>Dispute window (seconds)</label>
              <input type="number" min="1" value={windowSecs} onChange={(e) => setWindowSecs(e.target.value)} />
            </div>
          </div>
          <button className="btn btn-primary" disabled={busy || !publicKey || !program} onClick={lock}>
            {busy ? <><span className="spinner" /> Locking USDC…</> : publicKey ? `Lock ${amount} USDC in escrow` : "Connect a wallet first"}
          </button>
          {sig && <a className="small" href={explorerTx(sig)} target="_blank" rel="noreferrer">View transaction ↗</a>}
          {error && <div className="note note-bad">{error}</div>}
        </section>
      )}
    </main>
  );
}
