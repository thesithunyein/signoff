"use client";

import { useEffect, useRef, useState } from "react";
import { usePollar } from "@/lib/pollar";

const STEP_COPY: Record<string, string> = {
  creating_session: "Opening a session…",
  entering_email: "Sending your code…",
  sending_email: "Sending your code…",
  entering_code: "Enter the code we emailed you.",
  verifying_email_code: "Checking your code…",
  authenticating: "Signing you in…",
};

/** Pollar email login. Students get a Solana wallet with no seed phrase and no SOL. */
export function StudentLogin() {
  const { status, authStep, message, address, email, beginEmail, sendEmailCode, verifyEmailCode, logout } = usePollar();
  const [mail, setMail] = useState("");
  const [code, setCode] = useState("");
  const sent = useRef(false);

  // beginEmailLogin() lands in `entering_email`; only then can the code be sent.
  useEffect(() => {
    if (status !== "authenticating") {
      sent.current = false;
      return;
    }
    if (authStep === "entering_email" && !sent.current && mail.includes("@")) {
      sent.current = true;
      sendEmailCode(mail.trim());
    }
  }, [status, authStep, mail, sendEmailCode]);

  if (status === "no-key") return <div className="note note-warn">Pollar key missing: set NEXT_PUBLIC_POLLAR_KEY.</div>;

  if (status === "ready" && address) {
    return (
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div className="small muted">Signed in with Pollar{email ? ` as ${email}` : ""}</div>
          <div className="mono">{address}</div>
        </div>
        <button className="btn" onClick={logout}>Sign out</button>
      </div>
    );
  }
  if (status === "ready" && !address) {
    return <div className="note note-warn">Signed in, but no Solana wallet was returned. Check that Solana is enabled for this app in the Pollar dashboard.</div>;
  }

  if (status === "authenticating" && authStep === "entering_code") {
    return (
      <form className="stack" onSubmit={(e) => { e.preventDefault(); verifyEmailCode(code.trim()); }}>
        <label>Code sent to {mail}</label>
        <input inputMode="numeric" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
        <button className="btn btn-primary" disabled={code.trim().length < 4}>Verify</button>
      </form>
    );
  }

  const busy = status === "authenticating" || status === "initialising";
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (mail.includes("@")) beginEmail(); }}>
      <label>Your email: Pollar creates a wallet for you. No seed phrase, no gas.</label>
      <input type="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="you@university.edu" />
      <button className="btn btn-primary" disabled={busy || !mail.includes("@")}>
        {busy ? <><span className="spinner" /> {STEP_COPY[authStep] ?? "Working…"}</> : "Continue with email"}
      </button>
      {status === "error" && <div className="note note-bad">{message ?? "Pollar sign-in failed."}</div>}
    </form>
  );
}
