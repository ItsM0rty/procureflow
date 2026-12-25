// Unit conversion lives here and nowhere else.

const ALIASES: Record<string, string> = {
  pcs: "PCS",
  pc: "PCS",
  piece: "PCS",
  pieces: "PCS",
  ea: "PCS",
  each: "PCS",
  unit: "PCS",
  units: "PCS",
  nos: "PCS",
  pair: "PAIR",
  pairs: "PAIR",
  pr: "PAIR",
  prs: "PAIR",
  btl: "BTL",
  bottle: "BTL",
  bottles: "BTL",
  box: "BOX",
  boxes: "BOX",
  bx: "BOX",
  pkt: "PKT",
  pkts: "PKT",
  pack: "PKT",
  packet: "PKT",
  doz: "DOZ",
  dozen: "DOZ",
};

/** Units that hold other things. They only convert if the document prints a pack size. */
const CONTAINERS = new Set(["BOX", "PKT", "DOZ"]);

export interface Pack {
  size: number;
  unit: string;
}

export interface Measure {
  /** What the document says, tidied to one spelling: BOX, PCS, PAIR. */
  uom: string;
  /** The unit used for comparison. Same as uom unless a pack size was printed. */
  base: string;
  /** How many base units are in one uom. */
  perUom: number;
}

export const cleanUom = (raw: string | null) => (raw ? (ALIASES[raw.trim().toLowerCase()] ?? null) : null);

export function measure(rawUnit: string | null, pack?: Pack): Measure | null {
  const uom = cleanUom(rawUnit);
  if (!uom) return null;
  const packUnit = pack && CONTAINERS.has(uom) ? cleanUom(pack.unit) : null;
  // A pack size given in containers ("50 BOX") says nothing about what's inside.
  if (pack && packUnit && !CONTAINERS.has(packUnit)) return { uom, base: packUnit, perUom: pack.size };
  return { uom, base: uom, perUom: 1 };
}

/** True when the quote prints a unit and it means something other than the one the model returned. */
export function unitWasChanged(returned: string | null, quote: string) {
  const uom = cleanUom(returned);
  const printed = (quote.match(/[A-Za-z]+/g) ?? []).map(cleanUom).filter(Boolean);
  return Boolean(uom && printed.length && !printed.includes(uom));
}
