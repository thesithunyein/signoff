import { PublicKey } from "@solana/web3.js";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
export const USDC_DECIMALS = 6;
export const usdcMint = () => new PublicKey(must("NEXT_PUBLIC_USDC_MINT", process.env.NEXT_PUBLIC_USDC_MINT));
export const verifierKey = () => new PublicKey(must("NEXT_PUBLIC_VERIFIER", process.env.NEXT_PUBLIC_VERIFIER));
export const arbiterKeyOr = (fallback: PublicKey) =>
  process.env.NEXT_PUBLIC_ARBITER ? new PublicKey(process.env.NEXT_PUBLIC_ARBITER) : fallback;
export const POLLAR_KEY = process.env.NEXT_PUBLIC_POLLAR_KEY || "";

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
export const fmtUsdc = (base: string | number | bigint) =>
  (Number(base) / 10 ** USDC_DECIMALS).toLocaleString(undefined, { maximumFractionDigits: 2 });
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function must(name: string, v: string | undefined): string {
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}
