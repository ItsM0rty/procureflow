export type DocKind = "rfq" | "quote" | "invoice";

export type Field =
  | "document_number"
  | "supplier_name"
  | "document_date"
  | "need_by_date"
  | "delivery_date"
  | "valid_until"
  | "description"
  | "quantity"
  | "pack_size"
  | "unit_price"
  | "line_total"
  | "subtotal"
  | "gst_rate"
  | "gst_amount"
  | "total";

/** One thing the model says it read. Nothing here is trusted until verify.ts has seen it. */
export interface Fact {
  doc: DocKind;
  /** Line item number, or null for document-level facts. */
  item: number | null;
  field: Field;
  /** The number or text as printed. Dates are YYYY-MM-DD. */
  value: string | number;
  raw_unit: string | null;
  /** Line number in the source document, for example "L12". */
  line_ref: string;
  exact_quote: string;
}

export type Mode = "strict" | "naive";

export interface CaseDocs {
  id: string;
  label: string;
  title: string;
  /** What the first item is called, in the plural. */
  noun: string;
  supplier: string;
  buyer: string;
  docs: Record<DocKind, string>;
}

/** What each recorded run concluded about the bolt price in the unit trap. */
export type RunHistory = Record<Mode, { run: number; price: "PASS" | "FLAG" | "NOT_RUN" }[]>;
