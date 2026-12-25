import type { Fact, Mode } from "./types.ts";

export interface VerifiedFact extends Fact {
  /** 1-based line and column of the quote in the source document. */
  line: number;
  start: number;
}

export interface DroppedFact {
  fact: Fact;
  reason: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reads "19/11/2026" (day first) and "05 Nov 2026". Returns YYYY-MM-DD. */
export function parsePrintedDate(text: string): string | null {
  const slash = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) return `${slash[3]}-${slash[2].padStart(2, "0")}-${slash[1].padStart(2, "0")}`;
  const words = text.match(/(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/);
  const month = words ? MONTHS.indexOf(words[2].toLowerCase()) + 1 : 0;
  return words && month ? `${words[3]}-${String(month).padStart(2, "0")}-${words[1].padStart(2, "0")}` : null;
}

const printedNumbers = (text: string) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, "")));

export function valueIsPrinted(f: Fact) {
  if (f.field.endsWith("_date") || f.field === "valid_until") return parsePrintedDate(f.exact_quote) === f.value;
  if (typeof f.value === "number") return printedNumbers(f.exact_quote).includes(f.value);
  return f.exact_quote.includes(String(f.value));
}

function unitIsPrinted(f: Fact) {
  if (!f.raw_unit) return true;
  const words: string[] = f.exact_quote.toLowerCase().match(/[a-z]+/g) ?? [];
  const unit = f.raw_unit.toLowerCase();
  // Whole words only, so "pc" isn't found inside "pcs". Symbols such as % have no word to match.
  return /[a-z]/.test(unit) ? words.includes(unit) : f.exact_quote.includes(unit);
}

/**
 * Stage 2. Both modes: the quote must appear, character for character, on the line the model cited.
 * Strict mode also requires the value and the raw unit to be printed inside that quote.
 * Naive mode can't have that rule: its prompt asked for standard units, not the printed ones.
 */
export function verifyFacts(facts: Fact[], docs: Record<Fact["doc"], string>, mode: Mode) {
  const verified: VerifiedFact[] = [];
  const dropped: DroppedFact[] = [];

  for (const fact of facts) {
    const line = Number(/^L(\d+)$/.exec(fact.line_ref)?.[1]);
    const text = docs[fact.doc]?.split("\n")[line - 1];
    const start = text && fact.exact_quote ? text.indexOf(fact.exact_quote) : -1;

    let reason = "";
    if (start < 0) {
      reason = docs[fact.doc]?.includes(fact.exact_quote || "\0")
        ? `The quote isn't on line ${line || "cited"}`
        : `The quote isn't in the ${fact.doc}`;
    } else if (mode === "strict" && !valueIsPrinted(fact)) {
      reason = `${fact.value} isn't printed in the quote`;
    } else if (mode === "strict" && !unitIsPrinted(fact)) {
      reason = `The unit "${fact.raw_unit}" isn't printed in the quote`;
    }

    if (reason) dropped.push({ fact, reason });
    else verified.push({ ...fact, line, start });
  }
  return { verified, dropped };
}
