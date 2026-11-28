import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import idlJson from "./idl/signoff.json";
import type { Signoff } from "./idl/signoff";
import type { EscrowStatus, OnchainEscrow } from "./types";
import { bytesToHex } from "./hash";

export const IDL = idlJson as Signoff;
export const PROGRAM_ID = new PublicKey(IDL.address);

export type SignoffProgram = Program<Signoff>;

export function makeProgram(connection: Connection, wallet: AnchorProvider["wallet"]): SignoffProgram {
  const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
  return new Program<Signoff>(IDL, provider);
}

export function escrowPda(client: PublicKey, escrowId: bigint): PublicKey {
  const id = new Uint8Array(8);
  new DataView(id.buffer).setBigUint64(0, escrowId, true);
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("escrow"), client.toBytes(), id],
    PROGRAM_ID
  )[0];
}

export const vaultOf = (mint: PublicKey, escrow: PublicKey) =>
  getAssociatedTokenAddressSync(mint, escrow, true);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toView(address: PublicKey, a: any): OnchainEscrow {
  return {
    address: address.toBase58(),
    client: a.client.toBase58(),
    freelancer: a.freelancer.toBase58(),
    verifier: a.verifier.toBase58(),
    arbiter: a.arbiter.toBase58(),
    mint: a.mint.toBase58(),
    amount: a.amount.toString(),
    status: Object.keys(a.status)[0] as EscrowStatus,
    attempts: a.attempts,
    criteriaHash: bytesToHex(a.criteriaHash),
    evidenceHash: bytesToHex(a.evidenceHash),
    reportHash: bytesToHex(a.reportHash),
    createdAt: a.createdAt.toNumber(),
    deadline: a.deadline.toNumber(),
    disputeWindow: a.disputeWindow.toNumber(),
    releaseAt: a.releaseAt.toNumber(),
  };
}
