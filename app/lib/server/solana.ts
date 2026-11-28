import "server-only";
import { Connection, Keypair, PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import { RPC_URL } from "../config";
import { makeProgram, toView } from "../program";

let cached: { kp: Keypair } | null = null;

export function verifierKeypair(): Keypair {
  if (cached) return cached.kp;
  const raw = process.env.VERIFIER_SECRET_KEY;
  if (!raw) throw new Error("VERIFIER_SECRET_KEY is not set");
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
  cached = { kp };
  return kp;
}

export const connection = () => new Connection(RPC_URL, "confirmed");

/** Program instance that signs as the verifier. Server only. */
export function serverProgram() {
  const kp = verifierKeypair();
  const wallet = {
    publicKey: kp.publicKey,
    payer: kp,
    async signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T> {
      if (tx instanceof VersionedTransaction) tx.sign([kp]);
      else tx.partialSign(kp);
      return tx;
    },
    async signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> {
      for (const tx of txs) await this.signTransaction(tx);
      return txs;
    },
  };
  return makeProgram(connection(), wallet);
}

export async function fetchEscrow(address: string) {
  const program = serverProgram();
  const key = new PublicKey(address);
  const acc = await program.account.escrow.fetchNullable(key);
  return acc ? { program, key, raw: acc, view: toView(key, acc) } : null;
}
