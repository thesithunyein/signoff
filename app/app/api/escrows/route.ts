import { NextResponse } from "next/server";
import { fetchEscrow } from "@/lib/server/solana";
import { db } from "@/lib/server/supabase";
import { hashJson } from "@/lib/hash";
import { errMessage, fail, parsePubkey } from "@/lib/server/http";
import type { Criteria } from "@/lib/types";

export const runtime = "nodejs";

// Register off-chain metadata for an escrow that already exists on-chain.
// Accepted only if the criteria hash to exactly what the program stored.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const key = parsePubkey(body?.escrow);
    const criteria = body?.criteria as Criteria | undefined;
    if (!key || !criteria?.title || !Array.isArray(criteria.items)) return fail(400, "Bad request");

    const found = await fetchEscrow(key.toBase58());
    if (!found) return fail(404, "Escrow not found on-chain");
    const clean: Criteria = { title: String(criteria.title), items: criteria.items.map(String) };
    const hash = await hashJson(clean);
    if (hash !== found.view.criteriaHash) return fail(409, "Criteria don't match the on-chain hash");

    const { error } = await db().from("escrows").upsert({
      escrow_pda: found.view.address,
      client: found.view.client,
      freelancer: found.view.freelancer,
      title: clean.title,
      criteria: clean,
      criteria_hash: hash,
      amount: Number(found.view.amount),
    } as never);
    if (error) return fail(500, error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(500, errMessage(e));
  }
}
