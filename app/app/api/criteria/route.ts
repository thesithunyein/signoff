import { NextResponse } from "next/server";
import { transcribe } from "@/lib/server/elevenlabs";
import { briefToCriteria } from "@/lib/server/llm";
import { errMessage, fail } from "@/lib/server/http";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST multipart {audio} (voice brief) or JSON {text} (typed brief).
export async function POST(req: Request) {
  try {
    let transcript = "";
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await req.formData();
      const audio = form.get("audio");
      if (!(audio instanceof Blob) || audio.size === 0) return fail(400, "No audio received");
      if (audio.size > 10 * 1024 * 1024) return fail(413, "Recording too long");
      transcript = await transcribe(audio);
    } else {
      const body = await req.json().catch(() => ({}));
      transcript = String(body?.text ?? "").trim();
    }
    if (transcript.length < 10) return fail(400, "The brief is too short. Say or type what you need.");
    const criteria = await briefToCriteria(transcript);
    return NextResponse.json({ transcript, criteria });
  } catch (e) {
    return fail(500, errMessage(e));
  }
}
