import type { Fact, Field, Mode } from "../lib/types.ts";

type Raw = Omit<Fact, "raw_unit" | "doc" | "field"> & { doc: string; field: string; raw_unit?: string | null; unit?: string | null };
export interface Recording {
  meta: { mode: string; run: number; model: string; recorded: string; input_sha256: string };
  facts: Record<string, Raw[]>;
}
export type Recordings = Record<Mode, Recording>;

const NUMERIC = new Set<string>([
  "quantity",
  "pack_size",
  "unit_price",
  "line_total",
  "subtotal",
  "gst_rate",
  "gst_amount",
  "total",
] satisfies Field[]);

/** Models sometimes return "5,000" as text. Reading it as a number changes its type, not its value. */
const asNumber = (v: string | number) => {
  const n = Number(String(v).replace(/[$,%\s]/g, ""));
  return Number.isFinite(n) ? n : v;
};

/** The naive prompt returns "unit", the strict one "raw_unit". Everything after this reads one name. */
export const factsFrom = (recording: Recording, caseId: string): Fact[] =>
  recording.facts[caseId].map(({ unit, raw_unit, ...f }) => ({
    ...(f as Pick<Fact, "doc" | "field" | "line_ref" | "exact_quote">),
    value: NUMERIC.has(f.field) ? asNumber(f.value) : f.value,
    item: f.item ?? null,
    raw_unit: raw_unit ?? unit ?? null,
  }));
