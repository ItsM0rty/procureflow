import { factFinder, type Status } from "./check.ts";
import { showFact } from "./format.ts";
import { cents, count, money } from "./money.ts";
import type { Run } from "./pipeline.ts";
import type { CaseDocs, DocKind } from "./types.ts";
import { measure, unitWasChanged } from "./units.ts";
import { valueIsPrinted } from "./verify.ts";

export interface Side {
  /** Number of single items, after converting boxes and dozens. */
  n: number;
  /** The words on the document, with the part that decides the count or price in the middle. */
  line: [before: string, mark: string, after: string];
  price: string;
}

export type Story =
  | { kind: "count"; title: string; detail: string; round: boolean; asked: Side; offered: Side; billed: Side }
  | { kind: "sum"; title: string; detail: string; asked: Side; billed: Side; qty: number; each: string; expected: number; printed: number };

const whole = (c: number) => (c % 100 ? money(c) : `$${count(c / 100)}`);
const tidy = (text: string) => text.replace(/\s+/g, " ");

function side(run: Run, docs: CaseDocs["docs"], doc: DocKind, item: number, key: "unit_price" | "line_total"): Side | null {
  const find = factFinder(run.verified);
  const qty = find(doc, "quantity", item);
  const mark = find(doc, key, item);
  const total = find(doc, "line_total", item);
  const pack = find(doc, "pack_size", item);
  const m = qty && measure(qty.raw_unit, pack && { size: Number(pack.value), unit: pack.raw_unit ?? "" });
  if (!qty || !m) return null;
  const text = docs[doc].split("\n")[qty.line - 1];
  // "(50 pcs)" is part of the price, so it's marked with it.
  const end = mark ? Math.max(mark.start + mark.exact_quote.length, key === "unit_price" && pack?.line === mark.line ? pack.start + pack.exact_quote.length : 0) : 0;
  return {
    n: Number(qty.value) * m.perUom,
    line: mark ? [tidy(text.slice(qty.start, mark.start)), tidy(text.slice(mark.start, end)), tidy(text.slice(end))] : [tidy(qty.exact_quote), "", ""],
    price: total ? showFact(total) : "",
  };
}

/** The row this case turns on: the first price or total that's wrong, or the first price when nothing is. */
const keyRow = (run: Run) => run.rows.find((r) => r.status === "FLAG" && r.item !== null && !r.id.endsWith("-quantity"))?.id ?? "1-price";

/** What happened, in one title and three cards. Always told from the strict run, so it's what the documents really say. */
export function tellStory(run: Run, c: CaseDocs): Story {
  const find = factFinder(run.verified);
  const row = run.rows.find((r) => r.id === keyRow(run))!;
  const item = row.item!;
  const [asked, offered, billed] = (["rfq", "quote", "invoice"] as const).map((d) => side(run, c.docs, d, item, row.id.endsWith("-total") ? "line_total" : "unit_price")!);

  if (row.id.endsWith("-total")) {
    const qty = Number(find("invoice", "quantity", item)!.value);
    const each = cents(Number(find("invoice", "unit_price", item)!.value));
    const printed = cents(Number(row.cells.invoice!.fact.value));
    const expected = qty * each;
    return {
      kind: "sum",
      title: printed > expected ? "The supplier overcharged you" : "The supplier’s total is too low",
      detail: `${count(qty)} ${c.noun} at ${whole(each)} each should cost ${whole(expected)}. The bill says ${whole(printed)}.`,
      asked,
      billed,
      qty,
      each: whole(each),
      expected,
      printed,
    };
  }

  const gap = offered.n - billed.n;
  const title = gap
    ? gap > 0 ? "The supplier overcharged you" : "The supplier billed for more than they offered"
    : "The bill is correct";
  const short = (s: Side) => s.price.replace(".00", "");
  const detail = gap
    ? `They offered ${count(offered.n)} ${c.noun} for ${short(offered)}. They billed ${short(billed)} for ${gap > 0 ? "only " : ""}${count(billed.n)}.`
    : `They offered ${count(offered.n)} ${c.noun} for ${short(offered)}, and that’s what they billed.`;
  const round = measure(find("rfq", "quantity", item)!.raw_unit)?.base !== "PCS";
  return { kind: "count", title, detail, round, asked, offered, billed };
}

export interface Trace {
  doc: DocKind;
  /** What the document prints, or null when the model's quote isn't on it. */
  line: number | null;
  printed: string;
  wrote: string;
  changed: boolean;
  /** Null when the fact was thrown out before any check. */
  result: { status: Status; text: string; offered: string } | null;
  missed: boolean;
}

/** Follows one value from the supplier's document, through the model, to the check. */
export function traceFact(run: Run, strict: Run): Trace {
  const id = keyRow(strict);
  if (run.dropped.length) {
    const { fact } = run.dropped[0];
    const real = factFinder(strict.verified)(fact.doc, fact.field, fact.item)!;
    return { doc: fact.doc, line: null, printed: tidy(real.exact_quote), wrote: tidy(fact.exact_quote), changed: true, result: null, missed: false };
  }
  const row = run.rows.find((r) => r.id === id)!;
  const { fact } = row.cells.invoice!;
  const quote = row.cells.quote!;
  const isPrice = id.endsWith("-price");
  return {
    doc: "invoice",
    line: fact.line,
    printed: tidy(fact.exact_quote),
    wrote: showFact(fact),
    changed: !valueIsPrinted(fact) || unitWasChanged(fact.raw_unit, fact.exact_quote),
    result: {
      status: row.status,
      text: row.status === "PASS" ? "Same price" : row.short,
      offered: isPrice ? (quote.derived ?? showFact(quote.fact)) : "",
    },
    missed: row.status === "PASS" && strict.rows.find((r) => r.id === id)!.status === "FLAG",
  };
}
