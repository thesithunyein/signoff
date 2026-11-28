import "server-only";
import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";

export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export function parsePubkey(v: unknown): PublicKey | null {
  try {
    return typeof v === "string" ? new PublicKey(v) : null;
  } catch {
    return null;
  }
}

export function errMessage(e: unknown) {
  const anyE = e as { error?: { errorMessage?: string }; message?: string };
  return anyE?.error?.errorMessage ?? anyE?.message ?? String(e);
}
