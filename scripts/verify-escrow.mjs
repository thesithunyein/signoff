// Independent check that an escrow's on-chain hashes match the published
// criteria and AI report. Exits non-zero unless everything matches.
//   node scripts/verify-escrow.mjs <escrow_address> <app_url>
// Example:
//   node scripts/verify-escrow.mjs 7xK…abc https://signoff.vercel.app
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Connection, PublicKey } from "@solana/web3.js";
import { BorshAccountsCoder } from "@coral-xyz/anchor";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";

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

const status = Object.keys(e.status)[0];
console.log(`escrow   ${escrowArg}\nstatus   ${status}\namount   ${Number(e.amount) / 1e6} (6-decimals)\n`);

check("criteria hash matches published criteria",
  sha(canonical(pub.meta?.criteria ?? null)) === hex(e.criteriaHash));

const last = pub.submissions?.[0];
if (e.attempts > 0) {
  check("latest AI report hash matches on-chain report_hash",
    !!last && sha(canonical(last.report)) === hex(e.reportHash));
  check("latest evidence hash matches on-chain evidence_hash",
    !!last && last.evidence_hash === hex(e.evidenceHash));
}
if (status === "released") {
  const ata = getAssociatedTokenAddressSync(e.mint, e.freelancer);
  const acc = await getAccount(conn, ata).catch(() => null);
  check("freelancer token account exists and holds at least the escrow amount",
    !!acc && acc.amount >= BigInt(e.amount.toString()), acc ? `balance ${Number(acc.amount) / 1e6}` : "");
}
console.log(ok ? "\nALL CHECKS PASSED" : "\nCHECKS FAILED");
process.exit(ok ? 0 : 1);
