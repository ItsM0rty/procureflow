import { cents, count, money } from "./money.ts";
import type { Fact } from "./types.ts";

export const DOC_LABELS = { rfq: "RFQ", quote: "Quote", invoice: "Invoice" } as const;

/** Shows a fact the way the model returned it, unit included. */
export function showFact(f: Fact): string {
  if (typeof f.value === "string") {
    return /^\d{4}-\d{2}-\d{2}$/.test(f.value)
      ? new Date(`${f.value}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : f.value;
  }
  if (f.field === "quantity" || f.field === "pack_size") return `${count(f.value)} ${f.raw_unit ?? ""}`.trim();
  if (f.field === "gst_rate") return `${f.value}%`;
  return `${money(cents(f.value))}${f.field === "unit_price" && f.raw_unit ? `/${f.raw_unit}` : ""}`;
}

/** Curly apostrophes for the screen. The exported JSON keeps plain ones. */
export const prose = (text: string) => text.replaceAll("'", "\u2019");
