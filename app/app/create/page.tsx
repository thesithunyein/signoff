"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { VoiceBrief } from "@/components/VoiceBrief";
import { Icon, SectionHead } from "@/components/Icon";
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

  const studentTrim = student.trim();
  const studentValid = (() => {
    try {
      return studentTrim.length > 0 && PublicKey.isOnCurve(new PublicKey(studentTrim).toBytes());
    } catch {
      return false;
    }
  })();
  const amountValid = Number(amount) > 0;
  const isSelf = !!publicKey && studentTrim === publicKey.toBase58();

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

  const step = !criteria ? 1 : 3;
  const windowLabel = (() => {
    const n = Number(windowSecs);
    if (!Number.isFinite(n) || n <= 0) return "the dispute window";
    if (n < 120) return `${n} seconds`;
    if (n < 7200) return `${Math.round(n / 60)} minutes`;
    return `${Math.round(n / 3600)} hours`;
  })();

  return (
    <main className="flow">
      <header className="page-head">
        <div>
          <span className="eyebrow">For clients</span>
          <h1 className="page-title">Hire a student</h1>
          <p className="page-sub">
            Describe the job, agree on what &ldquo;done&rdquo; means, and lock the payment. The student is paid only when the work checks out.
          </p>
        </div>
        <div className="page-actions"><WalletMultiButton /></div>
      </header>

      <ol className="stepper" aria-label="Progress">
        {["Describe the job", "Agree on criteria", "Lock the payment"].map((label, i) => {
          const n = i + 1;
          const state = n < step || (n === 2 && criteria) ? "done" : n === step ? "active" : "todo";
          return (
            <li key={label} className={`stepper-item is-${state}`}>
              <span className="stepper-dot">{state === "done" ? <Icon name="check" size={14} /> : n}</span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>

      <section className="card stack">
        <SectionHead icon="mic" step={1} title="Describe the job" hint="Speak it or type it. Plain language is fine." />
        <VoiceBrief onCriteria={(c) => setCriteria(c)} />
      </section>

      {criteria && (
        <section className="card stack">
          <SectionHead
            icon="checklist"
            step={2}
            title="Agree on what “done” means"
            hint="The AI reviewer checks the delivered page against exactly these. Edit anything before you lock."
          />
          <div>
            <label htmlFor="job-title">Job title</label>
            <input id="job-title" value={criteria.title} onChange={(e) => setCriteria({ ...criteria, title: e.target.value })} />
          </div>
          <ol className="crit-list">
            {criteria.items.map((item, i) => (
              <li key={i} className="crit-item">
                <span className="crit-num">{i + 1}</span>
                <input aria-label={`Criterion ${i + 1}`} value={item} onChange={(e) => editItem(i, e.target.value)} />
              </li>
            ))}
          </ol>
        </section>
      )}

      {criteria && (
        <section className="card stack">
          <SectionHead icon="lock" step={3} title="Lock the payment" hint="The USDC goes into a vault only the program controls." />
          <div>
            <label htmlFor="student-addr"><Icon name="user" size={15} className="label-icon" /> Student&apos;s wallet address</label>
            <input id="student-addr" className="mono" value={student} onChange={(e) => setStudent(e.target.value)} placeholder="Paste the address the student sent you" />
            {studentTrim && !studentValid && <p className="field-msg is-bad">That doesn&apos;t look like a Solana wallet address.</p>}
            {isSelf && <p className="field-msg is-bad">This is your own wallet. Paste the student&apos;s address instead.</p>}
            {studentTrim && studentValid && !isSelf && <p className="field-msg is-good"><Icon name="check" size={14} /> Valid Solana address</p>}
            {!studentTrim && (
              <p className="field-msg">
                The student opens <a href="/student" target="_blank" rel="noreferrer">I&apos;m a student</a>, signs in with their email and sends you the address shown there.
              </p>
            )}
          </div>
          <div className="grid3">
            <div>
              <label htmlFor="amt"><Icon name="coins" size={15} className="label-icon" /> Amount (USDC)</label>
              <input id="amt" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label htmlFor="dl"><Icon name="clock" size={15} className="label-icon" /> Deadline (hours)</label>
              <input id="dl" type="number" min="1" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
            <div>
              <label htmlFor="win"><Icon name="shield" size={15} className="label-icon" /> Dispute window (seconds)</label>
              <input id="win" type="number" min="1" value={windowSecs} onChange={(e) => setWindowSecs(e.target.value)} />
            </div>
          </div>

          <ul className="summary">
            <li><Icon name="lock" size={18} /> <span><b>{amountValid ? amount : "0"} USDC</b> moves into the escrow vault now.</span></li>
            <li><Icon name="sparkle" size={18} /> <span>The AI checks the work against <b>{criteria.items.filter((c) => c.trim()).length} criteria</b>, quoting evidence for each.</span></li>
            <li><Icon name="shield" size={18} /> <span>After an approval you have <b>{windowLabel}</b> to dispute before the program pays.</span></li>
            <li><Icon name="clock" size={18} /> <span>No passing work in <b>{hours} hours</b>? You can take the money back.</span></li>
          </ul>

          <button className="btn btn-primary btn-lg" disabled={busy || !publicKey || !program || !studentValid || isSelf || !amountValid} onClick={lock}>
            {busy ? <><span className="spinner" /> Locking USDC…</> : !publicKey ? "Connect a wallet first" : !studentValid ? "Add the student's address" : <><Icon name="lock" size={18} /> Lock {amount} USDC in escrow</>}
          </button>
          <p className="small muted center">30 seconds suits a demo; use a day or more for real jobs.</p>
          {sig && <a className="small" href={explorerTx(sig)} target="_blank" rel="noreferrer">View transaction <Icon name="external" size={14} /></a>}
          {error && <div className="note note-bad">{error}</div>}
        </section>
      )}
    </main>
  );
}
