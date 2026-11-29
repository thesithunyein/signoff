"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";

// Hero illustration: one escrow moving through its three stages, so a visitor
// understands the product in a few seconds. Decorative; the real flow is on /create.
const STAGES: { icon: IconName; label: string; detail: string }[] = [
  { icon: "lock", label: "Locked", detail: "Held by the program" },
  { icon: "sparkle", label: "AI checked", detail: "4 of 4 criteria met" },
  { icon: "coins", label: "Paid", detail: "Sent to the student" },
];
const STEP_MS = 2600;

export function HeroEscrowCard() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStage(STAGES.length - 1);
      return;
    }
    const t = setInterval(() => setStage((s) => (s + 1) % (STAGES.length + 1)), STEP_MS);
    return () => clearInterval(t);
  }, []);

  // One extra beat on "Paid" before the loop restarts.
  const shown = Math.min(stage, STAGES.length - 1);
  const paid = stage >= STAGES.length - 1;

  return (
    <div className="hero-card" aria-hidden="true">
      <div className="hc-top">
        <span>Escrow · Campus café site</span>
        <span className="hc-net">devnet</span>
      </div>

      <div className="hc-parties">
        <span className="hc-party"><span className="hc-avatar">C</span>Client</span>
        <span className="hc-flow"><Icon name="arrow" size={16} /></span>
        <span className="hc-party"><span className="hc-avatar is-student">S</span>Student</span>
      </div>

      <div className={`hc-amount ${paid ? "is-paid" : ""}`}>
        25.00 <span>USDC</span>
      </div>

      <ol className="hc-steps">
        {STAGES.map((s, i) => {
          const state = i < shown || (paid && i === shown) ? "done" : i === shown ? "active" : "todo";
          return (
            <li key={s.label} className={`hc-step is-${state}`}>
              <span className="hc-ic">{state === "done" ? <Icon name="check" size={14} /> : <Icon name={s.icon} size={14} />}</span>
              <span className="hc-label">{s.label}</span>
              <span className="hc-detail">{s.detail}</span>
            </li>
          );
        })}
      </ol>

      <div className="hc-bar"><i style={{ width: `${((shown + 1) / STAGES.length) * 100}%` }} /></div>
    </div>
  );
}
