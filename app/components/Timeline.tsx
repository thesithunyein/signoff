import type { EscrowStatus } from "@/lib/types";

export function Timeline({ status, attempts }: { status: EscrowStatus; attempts: number }) {
  const steps = ["Funded", "AI reviewed", "Dispute window", status === "refunded" ? "Refunded" : "Paid"];
  const reached =
    status === "funded" ? (attempts > 0 ? 1 : 0) : status === "approved" ? 2 : status === "disputed" ? 2 : 3;
  return (
    <div className="timeline">
      {steps.map((s, i) => {
        const cls = i < reached ? "done" : i === reached ? (status === "disputed" && i === 2 ? "current bad" : "current") : "";
        return (
          <div key={s} className={`step ${cls}`}>
            {i === 2 && status === "disputed" ? "Disputed" : s}
          </div>
        );
      })}
    </div>
  );
}
