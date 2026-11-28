import { speak } from "@/lib/server/elevenlabs";
import { db } from "@/lib/server/supabase";
import { errMessage, fail, parsePubkey } from "@/lib/server/http";
import type { Report } from "@/lib/types";

export const runtime = "nodejs";

// Reads the latest verdict aloud (ElevenLabs TTS).
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const key = parsePubkey(body?.escrow);
    if (!key) return fail(400, "Bad request");
    const { data } = await db()
      .from("submissions")
      .select("report")
      .eq("escrow_pda", key.toBase58())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const report = (data as { report: Report } | null)?.report;
    if (!report) return fail(404, "No verdict yet");
    const met = report.criteria.filter((c) => c.passed).length;
    const text = report.injection.detected
      ? `Submission rejected. The page contained text trying to manipulate the reviewer. ${report.summary}`
      : `${report.passed ? "Work approved" : "Not approved yet"}. ${met} of ${report.criteria.length} criteria met. ${report.summary}`;
    const audio = await speak(text.slice(0, 600));
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(500, errMessage(e));
  }
}
