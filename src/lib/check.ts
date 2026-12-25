import { cents, count, finePrice, gstOn, money } from "./money.ts";
import type { DocKind, Field } from "./types.ts";
import { measure, type Measure } from "./units.ts";
import type { DroppedFact, VerifiedFact } from "./verify.ts";

export type Status = "PASS" | "FLAG" | "NOT_RUN";

export interface Cell {
  fact: VerifiedFact;
  /** True when this is the document that disagrees. */
  off: boolean;
  /** What code worked out from the printed value, for example "1,000 PCS". */
  derived?: string;
}

export interface CheckRow {
  id: string;
  item: number | null;
  label: string;
  cells: Partial<Record<DocKind, Cell>>;
  status: Status;
  /** One or two plain sentences: what was compared and what came out. */
  note: string;
  /** The same finding in a few words, for the table. Empty when the check passed. */
  short: string;
}

/** Singapore GST since 1 January 2024. */
export const GST_RATE = 9;

export const DOC_NAMES: Record<DocKind, string> = { rfq: "RFQ", quote: "quote", invoice: "invoice" };
const BASE_NAMES: Record<string, [one: string, many: string]> = {
  PCS: ["piece", "pieces"],
  PAIR: ["pair", "pairs"],
  BTL: ["bottle", "bottles"],
  BOX: ["box", "boxes"],
  PKT: ["packet", "packets"],
  DOZ: ["dozen", "dozen"],
};
const many = (n: number, base: string) => `${count(n)} ${BASE_NAMES[base][n === 1 ? 0 : 1]}`;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

interface Amount extends Measure {
  value: number;
  fact: VerifiedFact;
}

export function factFinder(facts: VerifiedFact[]) {
  return (doc: DocKind, field: Field, item: number | null = null) =>
    facts.find((f) => f.doc === doc && f.field === field && f.item === item);
}

/** The scale both amounts share, or null when nothing on paper connects their units. */
function sharedScale(a: Amount, b: Amount): { base: string; a: number; b: number } | null {
  if (a.base === b.base) return { base: a.base, a: a.perUom, b: b.perUom };
  if (a.uom === b.uom) return { base: a.uom, a: 1, b: 1 };
  return null;
}

/** Stage 3. Takes verified facts only. No model, no network, no guesses. */
export function runChecks(facts: VerifiedFact[], dropped: DroppedFact[]): CheckRow[] {
  const find = factFinder(facts);
  const rows: CheckRow[] = [];

  const missing = (doc: DocKind, field: Field, item: number | null, what: string) =>
    dropped.some((d) => d.fact.doc === doc && d.fact.field === field && d.fact.item === item)
      ? `The ${DOC_NAMES[doc]}'s ${what} was dropped because its quote couldn't be verified.`
      : `The ${DOC_NAMES[doc]} doesn't state a ${what}.`;

  const amount = (doc: DocKind, field: "quantity" | "unit_price", item: number): Amount | null => {
    const fact = find(doc, field, item);
    if (!fact || typeof fact.value !== "number") return null;
    const pack = find(doc, "pack_size", item);
    const m = measure(fact.raw_unit, pack && { size: Number(pack.value), unit: pack.raw_unit ?? "" });
    return m && { ...m, value: fact.value, fact };
  };

  /** Why amount() came back empty, or undefined when it didn't. */
  const noAmount = (doc: DocKind, field: "quantity" | "unit_price", item: number) => {
    if (amount(doc, field, item)) return undefined;
    const what = field.replace("_", " ");
    return find(doc, field, item) ? `The ${DOC_NAMES[doc]}'s ${what} has no usable unit.` : missing(doc, field, item, what);
  };

  const items = [...new Set(facts.filter((f) => f.item !== null && f.field === "quantity").map((f) => f.item!))].sort((a, b) => a - b);

  /** qty x unit price in cents, or null when the two aren't in the same unit. */
  const lineCents = (doc: DocKind, item: number) => {
    const qty = amount(doc, "quantity", item);
    const price = amount(doc, "unit_price", item);
    return qty && price && qty.uom === price.uom ? Math.round(qty.value * cents(price.value)) : null;
  };

  for (const item of items) {
    // Quantity: RFQ to quote, then quote to invoice.
    {
      const row: CheckRow = { id: `${item}-quantity`, item, label: "Quantity", cells: {}, status: "PASS", note: "", short: "" };
      const [rfq, quote, invoice] = (["rfq", "quote", "invoice"] as const).map((d) => amount(d, "quantity", item));
      const all = { rfq, quote, invoice };
      for (const [doc, a] of Object.entries(all) as [DocKind, Amount | null][]) {
        if (a) row.cells[doc] = { fact: a.fact, off: false, derived: a.perUom > 1 ? `${count(a.value * a.perUom)} ${a.base}` : undefined };
      }
      const gap = (Object.keys(all) as DocKind[]).find((d) => !all[d]);
      const toRfq = rfq && quote && sharedScale(rfq, quote);
      const toQuote = quote && invoice && sharedScale(quote, invoice);
      if (gap) {
        Object.assign(row, { status: "NOT_RUN", note: noAmount(gap, "quantity", item) });
      } else if (!toRfq || !toQuote) {
        Object.assign(row, { status: "NOT_RUN", note: "The units differ and no pack size connects them." });
      } else {
        const quoteOff = rfq!.value * toRfq.a !== quote!.value * toRfq.b;
        const invoiceOff = quote!.value * toQuote.a !== invoice!.value * toQuote.b;
        if (quoteOff) row.cells.quote!.off = true;
        if (invoiceOff) row.cells.invoice!.off = true;
        const notes: string[] = [];
        if (invoiceOff)
          notes.push(
            `Invoice bills ${many(invoice!.value * toQuote.b, toQuote.base)}. The quote was for ${many(quote!.value * toQuote.a, toQuote.base)}.`,
          );
        if (quoteOff)
          notes.push(
            `The RFQ asked for ${many(rfq!.value * toRfq.a, toRfq.base)}. The quote offers ${many(quote!.value * toRfq.b, toRfq.base)}.`,
          );
        if (invoiceOff) {
          const gap = quote!.value * toQuote.a - invoice!.value * toQuote.b;
          row.short = `${many(Math.abs(gap), toQuote.base)} ${gap > 0 ? "short" : "extra"}`;
        } else if (quoteOff) row.short = "Not what you asked for";
        row.status = notes.length ? "FLAG" : "PASS";
        row.note = notes.join(" ") || `All three come to ${many(rfq!.value * toRfq.a, toRfq.base)}.`;
      }
      rows.push(row);
    }

    // Unit price: quote to invoice, compared per base unit by cross-multiplying so nothing is rounded.
    {
      const row: CheckRow = { id: `${item}-price`, item, label: "Unit price", cells: {}, status: "PASS", note: "", short: "" };
      const quote = amount("quote", "unit_price", item);
      const invoice = amount("invoice", "unit_price", item);
      const each = (a: Amount) => cents(a.value) / a.perUom;
      const perBase = (a: Amount) => (a.perUom > 1 ? `${finePrice(each(a))} per ${BASE_NAMES[a.base][0]}` : undefined);
      if (quote) row.cells.quote = { fact: quote.fact, off: false, derived: perBase(quote) };
      if (invoice) row.cells.invoice = { fact: invoice.fact, off: false, derived: perBase(invoice) };
      const shared = quote && invoice && sharedScale(quote, invoice);
      if (!quote || !invoice) {
        Object.assign(row, { status: "NOT_RUN", note: noAmount(quote ? "invoice" : "quote", "unit_price", item) });
      } else if (!shared) {
        Object.assign(row, { status: "NOT_RUN", note: "The units differ and no pack size connects them." });
      } else {
        const q = cents(quote.value) * shared.b;
        const i = cents(invoice.value) * shared.a;
        const per = BASE_NAMES[shared.base][0];
        const quoted = finePrice(cents(quote.value) / shared.a);
        const billed = finePrice(cents(invoice.value) / shared.b);
        if (q !== i) {
          row.cells.invoice!.off = true;
          const ratio = i / q;
          row.status = "FLAG";
          row.short = ratio >= 2 ? `${count(Math.round(ratio * 10) / 10)}× the price offered` : `Offered at ${quoted}`;
          row.note =
            ratio >= 2
              ? `Billed at ${billed} per ${per}, ${count(Math.round(ratio * 10) / 10)} times the ${quoted} quoted.`
              : `Billed at ${billed} per ${per}. Quoted at ${quoted}.`;
        } else {
          row.note = `Both come to ${quoted} per ${per}.`;
        }
      }
      rows.push(row);
    }

    // Line total: quantity x unit price on each priced document.
    {
      const row: CheckRow = { id: `${item}-total`, item, label: "Line total", cells: {}, status: "PASS", note: "", short: "" };
      const sums = new Set<string>();
      const wrong: [doc: DocKind, stated: string][] = [];
      let skipped = "";
      for (const doc of ["quote", "invoice"] as const) {
        const printed = find(doc, "line_total", item);
        const expected = lineCents(doc, item);
        if (printed) row.cells[doc] = { fact: printed, off: false };
        if (!printed || expected === null) {
          skipped ||= !printed
            ? missing(doc, "line_total", item, "line total")
            : (noAmount(doc, "quantity", item) ??
              noAmount(doc, "unit_price", item) ??
              `The ${doc}'s quantity and price use different units.`);
          continue;
        }
        const qty = Number(find(doc, "quantity", item)!.value);
        const price = cents(Number(find(doc, "unit_price", item)!.value));
        sums.add(`${count(qty)} × ${money(price)} = ${money(expected)}`);
        const stated = cents(Number(printed.value));
        if (stated !== expected) {
          row.cells[doc]!.off = true;
          wrong.push([doc, money(stated)]);
          row.short = `Should be ${money(expected)}`;
        }
      }
      const found =
        wrong.length === 2 && wrong[0][1] === wrong[1][1]
          ? `The quote and invoice both print ${wrong[0][1]}.`
          : wrong.map(([doc, stated]) => `The ${doc} prints ${stated}.`).join(" ");
      if (wrong.length) Object.assign(row, { status: "FLAG", note: `${[...sums].join(". ")}. ${found}` });
      else if (skipped) Object.assign(row, { status: "NOT_RUN", note: skipped });
      else row.note = `${[...sums].join(". ")}.`;
      rows.push(row);
    }
  }

  // Subtotal, GST and total, rebuilt from quantity x unit price.
  const rebuilt = (doc: DocKind) => {
    const lines = items.map((i) => lineCents(doc, i));
    return lines.length && lines.every((l) => l !== null) ? lines.reduce<number>((a, b) => a + b!, 0) : null;
  };
  const documentMath = (field: "subtotal" | "gst_amount" | "total", label: string, expect: (sub: number) => number, about: string) => {
    const row: CheckRow = { id: field, item: null, label, cells: {}, status: "PASS", note: "", short: "" };
    const notes: string[] = [];
    let skipped = "";
    let good = "";
    for (const doc of ["quote", "invoice"] as const) {
      const printed = find(doc, field);
      if (printed) row.cells[doc] = { fact: printed, off: false };
      const sub = rebuilt(doc);
      if (!printed || sub === null) {
        skipped ||= printed
          ? `One of the ${doc}'s lines couldn't be worked out, so this can't be rebuilt.`
          : missing(doc, field, null, label.toLowerCase());
        continue;
      }
      const expected = expect(sub);
      const diff = cents(Number(printed.value)) - expected;
      const rate = find(doc, "gst_rate");
      const wrongRate = field === "gst_amount" && rate && rate.value !== GST_RATE;
      if (field === "gst_amount" && rate) row.cells[doc]!.derived = `at ${rate.value}%`;
      good ||= `${about} ${money(expected)}.`;
      if (diff !== 0 || wrongRate) {
        row.cells[doc]!.off = true;
        row.short = `Should be ${money(expected)}${wrongRate || row.short.includes("%") ? ` at ${GST_RATE}%` : ""}`;
        const by = diff === 0 ? "" : ` ${money(Math.abs(diff))} ${diff > 0 ? "too high" : "too low"}`;
        notes.push(
          `${doc === "quote" ? "Quote" : "Invoice"}${by}${wrongRate ? `${by ? "," : ""} using ${rate!.value}% instead of ${GST_RATE}%` : ""}.`,
        );
      }
    }
    if (notes.length) Object.assign(row, { status: "FLAG", note: `${good} ${notes.join(" ")}` });
    else if (skipped) Object.assign(row, { status: "NOT_RUN", note: skipped });
    else row.note = good;
    rows.push(row);
  };
  documentMath("subtotal", "Subtotal", (s) => s, "The lines add up to");
  documentMath("gst_amount", "GST", (s) => gstOn(s, GST_RATE), `${GST_RATE}% of the correct subtotal is`);
  documentMath("total", "Total", (s) => s + gstOn(s, GST_RATE), "Rebuilt from the lines, the total is");

  // Dates against the RFQ's need-by date.
  const needBy = find("rfq", "need_by_date");
  const dates = (field: "delivery_date" | "valid_until", label: string, what: string, good: string, bad: string) => {
    const quoted = find("quote", field);
    const row: CheckRow = { id: field, item: null, label, cells: {}, status: "PASS", note: "", short: "" };
    if (needBy) row.cells.rfq = { fact: needBy, off: false };
    if (quoted) row.cells.quote = { fact: quoted, off: false };
    if (!needBy || !quoted) {
      Object.assign(row, {
        status: "NOT_RUN",
        note: needBy ? missing("quote", field, null, what) : missing("rfq", "need_by_date", null, "need-by date"),
      });
    } else {
      const ok = field === "delivery_date" ? quoted.value <= needBy.value : quoted.value >= needBy.value;
      if (!ok) row.cells.quote!.off = true;
      row.status = ok ? "PASS" : "FLAG";
      if (!ok) row.short = field === "delivery_date" ? "Arrives too late" : "Expires too early";
      row.note = `${ok ? good : bad} (${shortDate(String(needBy.value))}).`;
    }
    rows.push(row);
  };
  dates("delivery_date", "Delivery date", "delivery date", "Arrives by the date needed", "Arrives after the date needed");
  dates("valid_until", "Price held until", "price expiry date", "Price holds past the date needed", "Price expires before the date needed");

  for (const row of rows) if (row.status === "NOT_RUN") row.short = shortGap(row.note);
  return rows;
}

const shortGap = (note: string) => {
  if (note.includes("doesn't state")) return "Not stated";
  if (note.includes("was dropped")) return "Quote not found on the page";
  return note.includes("rebuilt") ? "Needs every line" : "Units can't be compared";
};
