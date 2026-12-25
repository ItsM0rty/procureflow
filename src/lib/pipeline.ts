import { runChecks, type CheckRow } from "./check.ts";
import type { CaseDocs, Fact, Mode } from "./types.ts";
import { verifyFacts, type DroppedFact, type VerifiedFact } from "./verify.ts";

export interface Run {
  extracted: number;
  verified: VerifiedFact[];
  dropped: DroppedFact[];
  rows: CheckRow[];
  counts: Record<CheckRow["status"], number>;
}

/** Extracted facts in, checked rows out. The model's work is already done by this point. */
export function runPipeline(facts: Fact[], docs: CaseDocs["docs"], mode: Mode): Run {
  const { verified, dropped } = verifyFacts(facts, docs, mode);
  const rows = runChecks(verified, dropped);
  const counts = { PASS: 0, FLAG: 0, NOT_RUN: 0 };
  for (const r of rows) counts[r.status]++;
  return { extracted: facts.length, verified, dropped, rows, counts };
}
