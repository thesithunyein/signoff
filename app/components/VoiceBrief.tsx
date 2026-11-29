"use client";

import { useRef, useState } from "react";
import type { Criteria } from "@/lib/types";
import { Icon } from "./Icon";

/** Record a spoken brief → ElevenLabs STT → LLM → criteria. Typing works too. */
export function VoiceBrief({ onCriteria }: { onCriteria: (c: Criteria, transcript: string) => void }) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  async function send(body: BodyInit, json: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/criteria", {
        method: "POST",
        body,
        headers: json ? { "Content-Type": "application/json" } : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setText(data.transcript);
      onCriteria(data.criteria, data.transcript);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (recording) {
      rec.current?.stop();
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        const form = new FormData();
        form.append("audio", blob, "brief.webm");
        void send(form, false);
      };
      rec.current = r;
      r.start();
      setRecording(true);
    } catch {
      setError("Microphone not available. Type the brief instead.");
    }
  }

  return (
    <div className="stack">
      <div className="voice-row">
        <button
          type="button"
          className={`voice-btn ${recording ? "is-recording" : ""}`}
          onClick={toggle}
          disabled={busy}
          aria-pressed={recording}
        >
          <span className="voice-ic"><Icon name={recording ? "stop" : "mic"} size={20} /></span>
          {recording ? "Stop and transcribe" : "Speak the job"}
        </button>
        <span className="voice-by">
          {recording ? <><span className="rec-dot" /> Listening…</> : <>Transcribed by <img src="/brands/elevenlabs.svg" alt="" width={16} height={16} /> ElevenLabs</>}
        </span>
      </div>
      <textarea
        aria-label="Job description"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="…or type it: I need a landing page for my café with a menu, opening hours and a contact form that works on mobile."
      />
      <button type="button" className="btn btn-lg" disabled={busy || text.trim().length < 10} onClick={() => send(JSON.stringify({ text }), true)}>
        {busy ? <><span className="spinner" /> Writing criteria…</> : <><Icon name="sparkle" size={18} /> Turn into acceptance criteria</>}
      </button>
      {error && <div className="note note-bad">{error}</div>}
    </div>
  );
}
