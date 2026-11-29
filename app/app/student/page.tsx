"use client";

import { useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useConnection } from "@solana/wallet-adapter-react";
import { StudentLogin } from "@/components/StudentLogin";
import { usePollar, type RampCorridor, type RampQuoteView } from "@/lib/pollar";
import { fmtUsdc, usdcMint } from "@/lib/config";

export default function StudentPage() {
  const { connection } = useConnection();
  const { address, loadCorridors, quoteOfframp } = usePollar();
  const [balance, setBalance] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [corridors, setCorridors] = useState<{ list: RampCorridor[]; live: boolean; note: string | null } | null>(null);
  const [pick, setPick] = useState(0);
  const [quotes, setQuotes] = useState<RampQuoteView[] | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);

  // Balance read straight from the chain: the student's USDC token account.
  useEffect(() => {
    if (!address) return;
    let stop = false;
    const read = async () => {
      try {
        const ata = getAssociatedTokenAddressSync(usdcMint(), new PublicKey(address));
        const acc = await getAccount(connection, ata);
        if (!stop) setBalance(acc.amount.toString());
      } catch {
        if (!stop) setBalance("0");
      }
    };
    void read();
    const t = setInterval(read, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [address, connection]);

  useEffect(() => {
    if (address) void loadCorridors().then(setCorridors);
  }, [address, loadCorridors]);

  async function quote() {
    const c = corridors?.list[pick];
    const amount = Number(balance) / 1e6;
    if (!c?.currency || amount <= 0) return;
    setQuoteErr(null);
    setQuotes(null);
    try {
      setQuotes(await quoteOfframp({ country: c.code, currency: c.currency, amount }));
    } catch (e) {
      setQuoteErr(e instanceof Error ? e.message : "Quote failed");
    }
  }

  const rampsMoved = !!corridors?.note?.includes("RAMPS_MOVED_TO_V3");

  return (
    <main className="stack" style={{ gap: 20, paddingTop: 20 }}>
      <h1 style={{ fontSize: 34 }}>Get paid for your work</h1>
      <section className="card">
        <StudentLogin />
      </section>

      {address && (
        <>
          <section className="grid2">
            <div className="card stack">
              <h3>Share this with your client</h3>
              <p className="small muted">
                They lock the payment to this address. You never need SOL or to sign a transaction. Always sign in with this same
                email: a different email gets a different wallet.
              </p>
              <div className="mono">{address}</div>
              <button
                className="btn"
                onClick={() => {
                  void navigator.clipboard.writeText(address);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied" : "Copy address"}
              </button>
            </div>
            <div className="card stack">
              <h3>Your balance</h3>
              <div className="big">{balance === null ? "…" : fmtUsdc(balance)} <span className="muted" style={{ fontSize: 18 }}>USDC</span></div>
              <p className="small muted">Read live from Solana devnet.</p>
            </div>
          </section>

          <section className="card stack">
            <h3>Cash-out quotes</h3>
            <p className="small muted">Live Pollar quotes for Solana USDC. The demo uses test tokens.</p>
            {rampsMoved ? (
              <div className="note small">
                Pollar has moved cash-out to its new Ramps API (v3), which needs Pollar SDK 0.12. Signoff currently uses
                SDK 0.11, so live quotes are paused here until that upgrade. Your balance and wallet are unaffected.
              </div>
            ) : (
              corridors?.note && <div className="note note-warn small">{corridors.note}</div>
            )}
            {!rampsMoved && (
            <div className="row">
              <select
                className="btn"
                value={pick}
                onChange={(e) => setPick(Number(e.target.value))}
              >
                {(corridors?.list ?? []).map((c, i) => (
                  <option key={c.code} value={i}>{c.code} · {c.currency ?? "?"}</option>
                ))}
              </select>
              <button className="btn" onClick={quote} disabled={!corridors?.list[pick]?.currency || Number(balance) <= 0}>Get live quote</button>
            </div>
            )}
            {quoteErr && <div className="note note-bad small">{quoteErr}</div>}
            {quotes && quotes.length === 0 && <div className="small muted">No provider quoted this corridor right now.</div>}
            {quotes?.map((q, i) => (
              <div key={i} className="row small" style={{ justifyContent: "space-between" }}>
                <span>{q.provider} · {q.rail}{q.recommended ? " · recommended" : ""}</span>
                <span className="muted">
                  {q.rate !== null ? `rate ${q.rate}` : ""} {q.fee !== null ? `· fee ${q.fee} ${q.feeCurrency ?? ""}` : ""} {q.estimatedTime ?? ""}
                </span>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
