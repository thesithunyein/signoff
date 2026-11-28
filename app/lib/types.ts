export type EscrowStatus = "funded" | "approved" | "disputed" | "released" | "refunded";

export interface Criteria {
  title: string;
  items: string[];
}

export interface CriterionResult {
  id: number;
  text: string;
  passed: boolean;
  evidence: string;
  reason: string;
}

export interface Report {
  version: 1;
  url: string;
  model: string;
  reviewed_at: string;
  evidence_markdown?: string;
  criteria: CriterionResult[];
  injection: { detected: boolean; prescan: string[]; notes: string };
  passed: boolean;
  summary: string;
}

export interface OnchainEscrow {
  address: string;
  client: string;
  freelancer: string;
  verifier: string;
  arbiter: string;
  mint: string;
  amount: string; // base units
  status: EscrowStatus;
  attempts: number;
  criteriaHash: string;
  evidenceHash: string;
  reportHash: string;
  createdAt: number;
  deadline: number;
  disputeWindow: number;
  releaseAt: number;
}

export interface Submission {
  id: number;
  url: string;
  evidence_hash: string;
  report: Report;
  report_hash: string;
  passed: boolean;
  injection_detected: boolean;
  attest_sig: string | null;
  created_at: string;
}

export interface EscrowView {
  onchain: OnchainEscrow;
  meta: { title: string; criteria: Criteria } | null;
  submissions: Submission[];
}
