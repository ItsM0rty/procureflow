import { factFinder, GST_RATE, type CheckRow } from "./check.ts";
import { cents, gstOn } from "./money.ts";
import type { CaseDocs, Mode } from "./types.ts";
import type { Run } from "./pipeline.ts";
import { measure } from "./units.ts";

/** "return": the supplier has to correct it. "accept": the buyer is fine with it and says why. */
export interface Decision {
  action: "return" | "accept";
  reason: string;
}
export type Decisions = Record<string, Decision>;

export const needsDecision = (row: CheckRow) => row.status !== "PASS";
export const undecided = (rows: CheckRow[], decisions: Decisions) => rows.filter((r) => needsDecision(r) && !decisions[r.id]);

const dollars = (c: number) => c / 100;

/**
 * Builds the purchase order from the verified quote. Amounts are always quantity x unit price, worked out here.
 * A decision records what the buyer did about a check. It never changes a number.
 */
export function buildOrder(c: CaseDocs, run: Run, decisions: Decisions, mode: Mode) {
  const find = factFinder(run.verified);
  const text = (doc: "rfq" | "quote" | "invoice", field: "document_number" | "supplier_name") => find(doc, field)?.value ?? null;
  const items = [...new Set(run.verified.filter((f) => f.doc === "quote" && f.field === "quantity").map((f) => f.item!))].sort(
    (a, b) => a - b,
  );

  const lines = items.flatMap((item) => {
    const qty = find("quote", "quantity", item);
    const price = find("quote", "unit_price", item);
    if (!qty || !price) return [];
    const pack = find("quote", "pack_size", item);
    const m = measure(qty.raw_unit, pack && { size: Number(pack.value), unit: pack.raw_unit ?? "" });
    return [
      {
        line: item,
        description: String((find("rfq", "description", item) ?? find("quote", "description", item))?.value ?? ""),
        quantity: Number(qty.value),
        uom: m?.uom ?? qty.raw_unit,
        ...(m && m.perUom > 1 ? { pack_size: m.perUom, base_quantity: Number(qty.value) * m.perUom, base_uom: m.base } : {}),
        unit_price: Number(price.value),
        net_amount: dollars(Math.round(Number(qty.value) * cents(Number(price.value)))),
        source: { document: "quote", line_ref: price.line_ref, exact_quote: price.exact_quote },
      },
    ];
  });

  const subtotal = lines.reduce((sum, l) => sum + cents(l.net_amount), 0);
  const gst = gstOn(subtotal, GST_RATE);
  const open = run.rows.filter(needsDecision);
  const returned = open.some((r) => decisions[r.id]?.action === "return");

  return {
    document_type: "purchase_order",
    rfq_number: text("rfq", "document_number"),
    supplier: { name: text("quote", "supplier_name"), quote_number: text("quote", "document_number") },
    buyer: c.buyer,
    currency: "SGD",
    lines,
    totals: { subtotal: dollars(subtotal), gst_rate: GST_RATE, gst_amount: dollars(gst), total: dollars(subtotal + gst) },
    invoice: { number: text("invoice", "document_number"), status: returned ? "return_to_supplier" : "ready_for_three_way_match" },
    checks: {
      extraction: mode,
      passed: run.counts.PASS,
      flagged: run.counts.FLAG,
      not_run: run.counts.NOT_RUN,
      decisions: open.map((r) => ({
        check: r.item ? `line ${r.item}: ${r.label.toLowerCase()}` : r.label.toLowerCase(),
        status: r.status,
        finding: r.note,
        decision: decisions[r.id]?.action === "return" ? "return_to_supplier" : "accepted",
        reason: decisions[r.id]?.reason ?? "",
      })),
    },
  };
}
