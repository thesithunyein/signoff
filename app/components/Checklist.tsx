import type { Criteria, Report } from "@/lib/types";

export function Checklist({ criteria, report }: { criteria: Criteria | null; report: Report | null }) {
  if (!criteria) return <p className="muted">Criteria not published.</p>;
  return (
    <div>
      {report?.injection.detected && (
        <div className="note note-bad" style={{ marginBottom: 12 }}>
          <strong>Manipulation attempt detected.</strong> The submitted page contains text aimed at the reviewer
          {report.injection.prescan.length ? ` (${report.injection.prescan.join("; ")})` : ""}. Automatically rejected.
          {report.injection.notes && <div className="small muted" style={{ marginTop: 6 }}>{report.injection.notes}</div>}
        </div>
      )}
      {criteria.items.map((text, i) => {
        const r = report?.criteria.find((c) => c.id === i + 1);
        const mark = !r ? "○" : r.passed ? "✓" : "✗";
        const color = !r ? "var(--muted)" : r.passed ? "var(--good)" : "var(--bad)";
        return (
          <div className="check" key={i}>
            <div style={{ color, fontWeight: 800 }}>{mark}</div>
            <div>
              <div>{text}</div>
              {r?.evidence && <div className="quote">“{r.evidence}”</div>}
              {r && <div className="small muted" style={{ marginTop: 4 }}>{r.reason}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
