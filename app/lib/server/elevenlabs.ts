import "server-only";

const BASE = "https://api.elevenlabs.io/v1";
const key = () => {
  const k = process.env.ELEVENLABS_API_KEY;
  if (!k) throw new Error("ELEVENLABS_API_KEY is not set");
  return k;
};

/** Speech-to-text ("Transcribe Speech" path). */
export async function transcribe(audio: Blob): Promise<string> {
  const form = new FormData();
  form.append("model_id", "scribe_v2");
  form.append("file", audio, "brief.webm");
  const res = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "xi-api-key": key() },
    body: form,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`ElevenLabs STT failed (${res.status}): ${JSON.stringify(json?.detail ?? json)}`);
  return String(json?.text ?? "").trim();
}

/** Text-to-speech ("Generate speech" path). Returns MP3 bytes. */
export async function speak(text: string): Promise<ArrayBuffer> {
  const voice = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
  const res = await fetch(`${BASE}/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
  });
  if (!res.ok) throw new Error(`ElevenLabs TTS failed (${res.status}): ${await res.text()}`);
  return res.arrayBuffer();
}
