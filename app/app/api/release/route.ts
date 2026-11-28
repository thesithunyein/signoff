import { NextResponse } from "next/server";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { fetchEscrow, verifierKeypair } from "@/lib/server/solana";
import { vaultOf } from "@/lib/program";
import { errMessage, fail, parsePubkey } from "@/lib/server/http";

export const runtime = "nodejs";

// Crank: anyone may trigger; the program enforces status + window. The server
// key only pays the fee (and the student's token-account rent if needed).
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const key = parsePubkey(body?.escrow);
    if (!key) return fail(400, "Bad request");
    const found = await fetchEscrow(key.toBase58());
    if (!found) return fail(404, "Escrow not found");
    const { view, program } = found;
    if (view.status !== "approved") return fail(409, `Escrow is ${view.status}`);
    if (Math.floor(Date.now() / 1000) < view.releaseAt) return fail(425, "Dispute window still open");

    const mint = new PublicKey(view.mint);
    const freelancer = new PublicKey(view.freelancer);
    const payer = verifierKeypair().publicKey;
    const sig = await program.methods
      .release()
      .accountsPartial({
        payer,
        escrow: key,
        freelancer,
        client: new PublicKey(view.client),
        mint,
        vault: vaultOf(mint, key),
        freelancerToken: getAssociatedTokenAddressSync(mint, freelancer),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    return NextResponse.json({ signature: sig });
  } catch (e) {
    const msg = errMessage(e);
    // Validator clock can trail wall time by a few seconds.
    if (/WindowOpen|window is still open/i.test(msg)) return fail(425, "Dispute window still open on-chain, retrying");
    return fail(500, msg);
  }
}
