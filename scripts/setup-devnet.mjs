// One-time devnet setup:
//   node scripts/setup-devnet.mjs <client_wallet_address> [existing_mint]
// - creates keys/verifier.json (server key that signs attest + release)
// - creates a 6-decimal test USDC mint (unless you pass one, e.g. Circle devnet USDC)
// - mints 1,000 test USDC to the client wallet (only for a mint we created)
// Prints the env vars to paste into app/.env.local and Vercel.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";

const RPC = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const [clientArg, mintArg] = process.argv.slice(2);
if (!clientArg) {
  console.error("usage: node scripts/setup-devnet.mjs <client_wallet_address> [existing_mint]");
  process.exit(1);
}
const conn = new Connection(RPC, "confirmed");
const payer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(path.join(os.homedir(), ".config/solana/id.json"), "utf8")))
);

fs.mkdirSync("keys", { recursive: true });
const verifierPath = "keys/verifier.json";
let verifier;
if (fs.existsSync(verifierPath)) {
  verifier = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(verifierPath, "utf8"))));
} else {
  verifier = Keypair.generate();
  fs.writeFileSync(verifierPath, JSON.stringify(Array.from(verifier.secretKey)), { mode: 0o600 });
}

// Fund the verifier so it can pay attest/release fees and the freelancer's token account rent.
const verifierBal = await conn.getBalance(verifier.publicKey);
if (verifierBal < 0.5 * LAMPORTS_PER_SOL) {
  await sendAndConfirmTransaction(
    conn,
    new Transaction().add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: verifier.publicKey, lamports: LAMPORTS_PER_SOL })),
    [payer]
  );
}

const client = new PublicKey(clientArg);
let mint;
if (mintArg) {
  mint = new PublicKey(mintArg);
  console.log("Using existing mint. Fund the client wallet from that mint's faucet.");
} else {
  mint = await createMint(conn, payer, payer.publicKey, null, 6);
  const ata = await getOrCreateAssociatedTokenAccount(conn, payer, mint, client);
  await mintTo(conn, payer, mint, ata.address, payer, 1_000 * 1_000_000);
  console.log("Created test USDC mint and minted 1,000 to the client wallet.");
}

console.log("\n# --- app/.env.local (server-only values marked) ---");
console.log(`NEXT_PUBLIC_RPC_URL=${RPC}`);
console.log(`NEXT_PUBLIC_USDC_MINT=${mint.toBase58()}`);
console.log(`NEXT_PUBLIC_VERIFIER=${verifier.publicKey.toBase58()}`);
console.log(`# SERVER ONLY — never prefix with NEXT_PUBLIC_`);
console.log(`VERIFIER_SECRET_KEY=${JSON.stringify(Array.from(verifier.secretKey))}`);
