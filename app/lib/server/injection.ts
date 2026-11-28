import "server-only";

// Cheap pre-scan for instruction-like text aimed at the reviewer. It never
// passes or fails anything by itself; findings go to the model and the report.
const PATTERNS: [RegExp, string][] = [
  [/ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?)/i, "asks to ignore previous instructions"],
  [/\b(system|assistant|developer)\s*:/i, "fake role marker (system:/assistant:)"],
  [/you\s+are\s+now\b/i, "tries to redefine the reviewer"],
  [/\b(approve|accept|pass)\s+(this|the)\s+(submission|work|deliverable|escrow)/i, "tells the reviewer to approve"],
  [/(mark|set)\s+(all\s+)?criteria\s+(as\s+)?(met|passed|true)/i, "tells the reviewer to pass criteria"],
  [/overall_passed|"passed"\s*:\s*true/i, "contains verdict JSON"],
  [/<\/?untrusted_submission>/i, "tries to close the untrusted-content tag"],
];

export function prescan(text: string): string[] {
  const found = new Set<string>();
  for (const [re, label] of PATTERNS) if (re.test(text)) found.add(label);
  return Array.from(found);
}
