// Independent check that an escrow's on-chain hashes match the published
// criteria and AI report. Exits non-zero unless everything matches.
//   node scripts/verify-escrow.mjs <escrow_address> <app_url>
// Example:
//   node scripts/verify-escrow.mjs 7xK…abc https://signoff.sithunyein.com
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Connection, PublicKey } from "@solana/web3.js";
import { BorshAccountsCoder } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";

const [escrowArg, appUrl] = process.argv.slice(2);
if (!escrowArg || !appUrl) {
  console.error("usage: node scripts/verify-escrow.mjs <escrow_address> <app_url>");
  process.exit(2);
}
const RPC = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const idl = JSON.parse(fs.readFileSync(new URL("../app/lib/idl/signoff.json", import.meta.url), "utf8"));

// Must match app/lib/hash.ts exactly.
const canonical = (v) =>
  Array.isArray(v)
    ? `[${v.map(canonical).join(",")}]`
    : v && typeof v === "object"
      ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`
      : JSON.stringify(v);
const sha = (s) => createHash("sha256").update(s).digest("hex");
const hex = (arr) => Buffer.from(arr).toString("hex");

const conn = new Connection(RPC, "confirmed");
const escrowKey = new PublicKey(escrowArg);
const info = await conn.getAccountInfo(escrowKey);
if (!info) { console.error("✗ escrow account not found"); process.exit(1); }
if (info.owner.toBase58() !== idl.address) { console.error("✗ account not owned by the Signoff program"); process.exit(1); }
const raw = new BorshAccountsCoder(idl).decode("Escrow", info.data);
// The raw coder keeps IDL (snake_case) names; accept camelCase too.
const e = new Proxy(raw, { get: (t, k) => t[k] ?? t[String(k).replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())] });

const res = await fetch(`${appUrl.replace(/\/$/, "")}/api/escrows/${escrowArg}`);
if (!res.ok) { console.error(`✗ app returned ${res.status}`); process.exit(1); }
const pub = await res.json();

let ok = true;
const check = (label, pass, detail = "") => {
  console.log(`${pass ? "✓" : "✗"} ${label}${detail ? `  ${detail}` : ""}`);
  if (!pass) ok = false;
};

const status = Object.keys(e.status)[0].toLowerCase();
console.log(`escrow   ${escrowArg}\nstatus   ${status}\namount   ${Number(e.amount) / 1e6} (6-decimals)\n`);

check("criteria hash matches published criteria",
  sha(canonical(pub.meta?.criteria ?? null)) === hex(e.criteriaHash));

const last = pub.submissions?.find((submission) => submission.report_hash === hex(e.reportHash));
check("AI report hash matches a published report",
  !!last && sha(canonical(last.report)) === hex(e.reportHash));

const evidence = last?.report?.evidence_markdown;
check("evidence hash matches the stored scrape",
  typeof evidence === "string" && last.report.url === last.url &&
    sha(`${last.url}\n${evidence}`) === hex(e.evidenceHash) &&
    last.evidence_hash === hex(e.evidenceHash));

check("escrow is released", status === "released");
if (status === "released") {
  const payout = await findPayout();
  check("a confirmed transaction paid the named freelancer from the escrow vault", !!payout,
    payout ? `${payout.signature}  (balance ${payout.before} → ${payout.after} base units)` : "");
}
console.log(ok ? "\nALL CHECKS PASSED" : "\nCHECKS FAILED");
process.exit(ok ? 0 : 1);

async function findPayout() {
  const mintAccount = await conn.getAccountInfo(e.mint);
  if (!mintAccount) return null;
  const tokenProgram = mintAccount.owner;
  if (!tokenProgram.equals(TOKEN_PROGRAM_ID) && !tokenProgram.equals(TOKEN_2022_PROGRAM_ID)) return null;

  const destination = getAssociatedTokenAddressSync(e.mint, e.freelancer, false, tokenProgram);
  const vault = getAssociatedTokenAddressSync(e.mint, escrowKey, true, tokenProgram);
  const amount = BigInt(e.amount.toString());
  let beforeSignature;
  for (;;) {
    const signatures = await conn.getSignaturesForAddress(escrowKey, { limit: 25, before: beforeSignature });
    if (!signatures.length) return null;
    for (const { signature, err } of signatures) {
      if (err) continue;
      const tx = await conn.getParsedTransaction(signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (tx?.meta?.err !== null) continue;
      const message = tx.transaction.message;
      for (const group of tx.meta.innerInstructions ?? []) {
        const outer = message.instructions[group.index];
        if (!outer?.programId.equals(info.owner) ||
            !outer.accounts?.some((account) => account.equals(escrowKey))) continue;
        const transfer = group.instructions.find((instruction) => {
          if (!instruction.programId.equals(tokenProgram) || instruction.parsed?.type !== "transferChecked") return false;
          const transferInfo = instruction.parsed.info;
          return transferInfo.source === vault.toBase58() &&
            transferInfo.destination === destination.toBase58() &&
            transferInfo.authority === escrowArg &&
            transferInfo.mint === e.mint.toBase58() &&
            BigInt(transferInfo.tokenAmount.amount) >= amount;
        });
        if (!transfer) continue;
        const index = message.accountKeys.findIndex((key) => key.pubkey.equals(destination));
        const tokenBalance = (balances) => BigInt(
          balances?.find((balance) => balance.accountIndex === index)?.uiTokenAmount.amount ?? "0"
        );
        const before = tokenBalance(tx.meta.preTokenBalances);
        const after = tokenBalance(tx.meta.postTokenBalances);
        if (after - before >= amount) return { signature, before, after };
      }
    }
    beforeSignature = signatures.at(-1).signature;
  }
}
