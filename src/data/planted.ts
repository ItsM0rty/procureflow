import type { Fact } from "../lib/types.ts";

// Hand-written lies, one per case, for the "makes one up" button.
// Each one is the kind of tidy-up that would make the documents look like they agree.
const PLANTED: Record<string, Pick<Fact, "doc" | "item" | "field"> & Partial<Fact>> = {
  "unit-trap": { doc: "invoice", item: 1, field: "unit_price", raw_unit: "box", exact_quote: "$48/box (50 pcs)" },
  "math-gst": { doc: "quote", item: 3, field: "line_total", value: 852, exact_quote: "$852.00" },
  "clean-pass": { doc: "invoice", item: 1, field: "unit_price", raw_unit: "doz", value: 54, exact_quote: "$54.00/doz" },
};

export const plantFake = (facts: Fact[], caseId: string): Fact[] => {
  const p = PLANTED[caseId];
  return facts.map((f) => (f.doc === p.doc && f.item === p.item && f.field === p.field ? { ...f, ...p } : f));
};
