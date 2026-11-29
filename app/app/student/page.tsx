"use client";

import { useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useConnection } from "@solana/wallet-adapter-react";
import { StudentLogin } from "@/components/StudentLogin";
import { usePollar, type RampCorridor, type RampQuoteResult } from "@/lib/pollar";
import { fmtUsdc, usdcMint } from "@/lib/config";

export default function StudentPage() {
  const { connection } = useConnection();
  const { address, loadCorridors, quoteOfframp } = usePollar();
  const [balance, setBalance] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [corridors, setCorridors] = useState<{ list: RampCorridor[]; live: boolean; note: string | null } | null>(null);
  const [pick, setPick] = useState(0);
  const [quotes, setQuotes] = useState<RampQuoteResult | null>(null);
  const [quoting, setQuoting] = useState(false);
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
    if (!c || amount <= 0) return;
    setQuoteErr(null);
    setQuotes(null);
    setQuoting(true);
    try {
      setQuotes(await quoteOfframp(c, amount));
    } catch (e) {
      setQuoteErr(e instanceof Error ? e.message : "Quote failed");
    } finally {
      setQuoting(false);
    }
  }

  const LEG: Record<string, string> = {
    PROVIDER_OFFRAMP: "pay out",
    PROVIDER_ONRAMP: "pay in",
    SWAP: "swap",
    BRIDGE: "bridge",
  };
  const eta = (s: number | null) => (s === null ? null : s < 3600 ? `~${Math.max(1, Math.round(s / 60))} min` : `~${Math.round(s / 3600)} h`);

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
            <h3>Cash out</h3>
            <p className="small muted">
              Live quotes from Pollar Ramps for turning your Solana USDC into local money. This demo pays in test USDC, so it shows
              prices only and never places an order.
            </p>
            {corridors?.note && <div className="note note-warn small">{corridors.note}</div>}
            {!corridors && <div className="small muted"><span className="spinner" /> Loading cash-out routes…</div>}
            {!!corridors?.list.length && (
              <div className="row">
                <select className="btn" value={pick} onChange={(e) => { setPick(Number(e.target.value)); setQuotes(null); }}>
                  {corridors.list.map((c, i) => (
                    <option key={c.key} value={i}>{c.country} · {c.currency} · {c.rail.replace("_", " ").toLowerCase()}</option>
                  ))}
                </select>
                <button className="btn" onClick={quote} disabled={quoting || Number(balance) <= 0}>
                  {quoting ? <><span className="spinner" /> Getting quotes…</> : Number(balance) > 0 ? `Quote ${fmtUsdc(balance ?? "0")} USDC` : "No balance to quote yet"}
                </button>
              </div>
            )}
            {quoteErr && <div className="note note-bad small">{quoteErr}</div>}
            {quotes && quotes.quotes.length === 0 && (
              <div className="note small">
                No provider quoted this route right now.{quotes.rejected[0] ? ` Pollar says: ${quotes.rejected[0]}` : ""}
              </div>
            )}
            {quotes?.quotes.map((q, i) => (
              <div key={i} className="quote-row">
                <div>
                  <div className="quote-out">{Number(q.amountOut).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {q.currency}</div>
                  <div className="small muted">for {Number(q.amountIn).toLocaleString(undefined, { maximumFractionDigits: 2 })} USDC{i === 0 ? " · best rate" : ""}</div>
                </div>
                <div className="small muted" style={{ textAlign: "right" }}>
                  <div>{q.legs.map((l) => LEG[l] ?? l.toLowerCase()).join(" → ")}</div>
                  <div>
                    {[
                      eta(q.etaSeconds),
                      q.fees.length ? `fees ${q.fees.map((f) => `${f.amount} ${f.currency}`).join(" + ")}` : null,
                    ].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
