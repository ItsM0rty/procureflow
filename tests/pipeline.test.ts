import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { inputHash } from "../scripts/hash.mts";
import { summarise } from "../scripts/summary.mts";
import { CASES } from "../src/data/documents.ts";
import { plantFake } from "../src/data/planted.ts";
import { factsFrom, type Recording } from "../src/data/recordings.ts";
import runs from "../src/data/runs.json";
import { gstOn } from "../src/lib/money.ts";
import { buildOrder, needsDecision, undecided, type Decisions } from "../src/lib/order.ts";
import { runPipeline } from "../src/lib/pipeline.ts";
import { tellStory, traceFact } from "../src/lib/story.ts";
import type { Fact, Mode } from "../src/lib/types.ts";
import { measure, unitWasChanged } from "../src/lib/units.ts";
import { parsePrintedDate, verifyFacts, valueIsPrinted } from "../src/lib/verify.ts";

const recording = (name: string) => JSON.parse(readFileSync(`recordings/${name}`, "utf8")) as Recording;
const caseOf = (id: string) => CASES.find((c) => c.id === id)!;
const run = (id: string, name = "strict-1.json", mode: Mode = "strict") =>
  runPipeline(factsFrom(recording(name), id), caseOf(id).docs, mode);
const flags = (r: ReturnType<typeof run>) => r.rows.filter((x) => x.status === "FLAG").map((x) => x.id);
const notRun = (r: ReturnType<typeof run>) => r.rows.filter((x) => x.status === "NOT_RUN").map((x) => x.id);

describe("strict mode", () => {
  const EXPECTED: Record<string, { flags: string[]; notRun: string[] }> = {
    "unit-trap": { flags: ["1-quantity", "1-price"], notRun: ["delivery_date"] },
    "math-gst": { flags: ["3-total", "subtotal", "gst_amount", "total"], notRun: ["valid_until"] },
    "clean-pass": { flags: [], notRun: [] },
  };
  const strictRuns = readdirSync("recordings").filter((f) => f.startsWith("strict-"));

  test("the run on screen gets every check right", () => {
    for (const [id, want] of Object.entries(EXPECTED)) {
      expect(flags(run(id)), id).toEqual(want.flags);
      expect(notRun(run(id)), id).toEqual(want.notRun);
    }
  });

  test.each(strictRuns)("%s flags the same problems, and any extra gap comes from a dropped quote", (name) => {
    for (const [id, want] of Object.entries(EXPECTED)) {
      const r = run(id, name);
      expect(flags(r), id).toEqual(want.flags);
      const extra = r.rows.filter((x) => x.status === "NOT_RUN" && !want.notRun.includes(x.id));
      expect(
        extra.every((x) => x.note.includes("was dropped")),
        id,
      ).toBe(true);
      expect(extra.length, id).toBe(r.dropped.length);
    }
  });

  test("one quote was dropped across the ten strict runs", () => {
    const gaps = strictRuns.flatMap((name) =>
      Object.keys(EXPECTED).flatMap((id) => run(id, name).dropped.map((d) => [name, id, d.fact.field])),
    );
    expect(gaps).toEqual([["strict-9.json", "math-gst", "quantity"]]);
  });

  test("the notes carry the right numbers", () => {
    const trap = run("unit-trap").rows;
    expect(trap.find((r) => r.id === "1-price")!.note).toBe("Billed at $48.00 per piece, 50 times the $0.96 quoted.");
    const math = run("math-gst").rows;
    expect(math.find((r) => r.id === "3-total")!.note).toBe("6 × $142.00 = $852.00. The quote and invoice both print $892.00.");
    expect(math.find((r) => r.id === "total")!.note).toContain("$1,538.21");
  });
});

describe("naive mode", () => {
  test("the run on screen hides the overcharge while every quote verifies", () => {
    const r = run("unit-trap", "naive-4.json", "naive");
    expect(r.dropped).toEqual([]);
    expect(flags(r)).toEqual([]);
    const price = r.rows.find((x) => x.id === "1-price")!;
    expect(price.status).toBe("PASS");
    expect(price.cells.invoice!.fact).toMatchObject({ raw_unit: "BOX", exact_quote: "$48/unit" });
  });

  test("strict verification would have dropped it", () => {
    const facts = factsFrom(recording("naive-4.json"), "unit-trap");
    const { dropped } = verifyFacts(facts, caseOf("unit-trap").docs, "strict");
    expect(dropped.some((d) => d.fact.exact_quote === "$48/unit")).toBe(true);
  });
});

describe("recordings", () => {
  test("were made from the current prompts and documents", () => {
    for (const f of readdirSync("recordings")) {
      expect(recording(f).meta.input_sha256, f).toBe(inputHash(f.startsWith("naive") ? "naive" : "strict"));
    }
  });
  test("the run history on the page matches them", () => expect(runs).toEqual(summarise()));
});

describe("verifier", () => {
  const docs = caseOf("unit-trap").docs;
  const base: Fact = { doc: "invoice", item: 1, field: "unit_price", value: 48, raw_unit: "unit", line_ref: "L7", exact_quote: "$48/unit" };
  const reason = (change: Partial<Fact>) => verifyFacts([{ ...base, ...change }], docs, "strict").dropped[0]?.reason;

  test("keeps a real quote", () => expect(reason({})).toBeUndefined());
  test("drops an invented quote", () => expect(reason({ exact_quote: "$48/box" })).toMatch(/isn't in the invoice/));
  test("drops a real quote on the wrong line", () => expect(reason({ line_ref: "L8" })).toMatch(/isn't on line 8/));
  test("drops a changed value", () => expect(reason({ value: 0.96 })).toMatch(/isn't printed/));
  test("drops a changed unit", () => expect(reason({ raw_unit: "box" })).toMatch(/"box" isn't printed/));
  test("accepts a symbol as a unit", () => {
    expect(reason({ field: "gst_rate", item: null, value: 9, raw_unit: "%", line_ref: "L12", exact_quote: "GST @ 9%" })).toBeUndefined();
  });
  test("survives missing or empty fields", () => {
    expect(reason({ exact_quote: "" })).toBeTruthy();
    expect(reason({ line_ref: "" })).toBeTruthy();
  });

  test.each(CASES.map((c) => c.id))("a planted fake in %s ends as not run, never as a pass", (id) => {
    const r = runPipeline(plantFake(factsFrom(recording("strict-1.json"), id), id), caseOf(id).docs, "strict");
    expect(r.dropped).toHaveLength(1);
    const { item, field } = r.dropped[0].fact;
    const row = r.rows.find((x) => x.id === `${item}-${field === "unit_price" ? "price" : "total"}`)!;
    expect(["NOT_RUN", "FLAG"]).toContain(row.status);
  });
});

describe("units, dates and money", () => {
  test("a box only converts when its pack size is printed", () => {
    expect(measure("box", { size: 50, unit: "pcs" })).toEqual({ uom: "BOX", base: "PCS", perUom: 50 });
    expect(measure("box")).toEqual({ uom: "BOX", base: "BOX", perUom: 1 });
    expect(measure("BTL", { size: 250, unit: "ml" })).toEqual({ uom: "BTL", base: "BTL", perUom: 1 });
    expect(measure("drum")).toBeNull();
  });
  test("tells a respelled unit from a changed one", () => {
    expect(unitWasChanged("EA", "24 pcs")).toBe(false);
    expect(unitWasChanged("BOX", "$48/unit")).toBe(true);
  });
  test("spots a converted number even when the unit is printed somewhere in the quote", () => {
    const qty = run("clean-pass", "naive-4.json", "naive").verified.find((f) => f.doc === "quote" && f.item === 1 && f.field === "quantity")!;
    expect(qty.value).toBe(120);
    expect(valueIsPrinted(qty)).toBe(false);
  });
  test("reads day-first dates", () => {
    expect(parsePrintedDate("19/11/2026")).toBe("2026-11-19");
    expect(parsePrintedDate("till 30 Nov 2026")).toBe("2026-11-30");
    expect(parsePrintedDate("ex-stock")).toBeNull();
  });
  test("rounds GST to the cent", () => {
    expect(gstOn(141120, 9)).toBe(12701);
    expect(gstOn(50, 9)).toBe(5);
  });
  test("reads numbers the model returned as text", () => {
    const fact = { doc: "rfq", item: 1, field: "quantity", value: "1,000", raw_unit: "PCS", line_ref: "L7", exact_quote: "1,000   PCS" };
    const [f] = factsFrom({ meta: {} as Recording["meta"], facts: { x: [fact] } }, "x");
    expect(f.value).toBe(1000);
  });
});

describe("the story on the page", () => {
  const story = (id: string) => tellStory(run(id), caseOf(id));
  test("says what happened in each case", () => {
    expect(story("unit-trap")).toMatchObject({ kind: "count", title: "The supplier overcharged you", detail: "They offered 1,000 bolts for $960. They billed $960 for only 20.", asked: { n: 1000 }, offered: { n: 1000 }, billed: { n: 20 } });
    expect(story("math-gst")).toMatchObject({ kind: "sum", title: "The supplier overcharged you", detail: "6 seals at $142 each should cost $852. The bill says $892.", expected: 85200, printed: 89200 });
    expect(story("clean-pass")).toMatchObject({ title: "The bill is correct", detail: "They offered 120 pairs of gloves for $540, and that’s what they billed.", offered: { n: 120 }, billed: { n: 120 } });
  });
  test("follows the price through each kind of AI answer", () => {
    const strict = run("unit-trap");
    expect(traceFact(strict, strict)).toMatchObject({ printed: "$48/unit", wrote: "$48.00/unit", changed: false, line: 7, missed: false, result: { status: "FLAG" } });
    expect(traceFact(run("unit-trap", "naive-4.json", "naive"), strict)).toMatchObject({ printed: "$48/unit", wrote: "$48.00/BOX", changed: true, line: 7, missed: true });
    const fake = runPipeline(plantFake(factsFrom(recording("strict-1.json"), "unit-trap"), "unit-trap"), caseOf("unit-trap").docs, "strict");
    expect(traceFact(fake, strict)).toMatchObject({ printed: "$48/unit", wrote: "$48/box (50 pcs)", line: null, result: null });
  });
  test("the runs that missed the price flagged nothing at all", () => {
    const missed = Array.from({ length: 10 }, (_, i) => run("unit-trap", `naive-${i + 1}.json`, "naive")).filter((r) => r.counts.FLAG === 0);
    expect(missed).toHaveLength(4);
  });
});

describe("purchase order", () => {
  test("uses quantity x unit price, not the printed totals", () => {
    const r = run("math-gst");
    const decisions: Decisions = Object.fromEntries(r.rows.filter(needsDecision).map((x) => [x.id, { action: "return", reason: "" }]));
    expect(undecided(r.rows, {})).toHaveLength(5);
    expect(undecided(r.rows, decisions)).toHaveLength(0);
    const po = buildOrder(caseOf("math-gst"), r, decisions, "strict");
    expect(po.totals).toEqual({ subtotal: 1411.2, gst_rate: 9, gst_amount: 127.01, total: 1538.21 });
    expect(po.invoice.status).toBe("return_to_supplier");
    expect(po.checks.decisions).toHaveLength(5);
  });
  test("keeps the quoted unit next to the converted one", () => {
    const po = buildOrder(caseOf("unit-trap"), run("unit-trap"), {}, "strict");
    expect(po.lines[0]).toMatchObject({
      quantity: 20,
      uom: "BOX",
      pack_size: 50,
      base_quantity: 1000,
      base_uom: "PCS",
      unit_price: 48,
      net_amount: 960,
    });
  });
  test("a clean order goes to the three-way match", () => {
    expect(buildOrder(caseOf("clean-pass"), run("clean-pass"), {}, "strict").invoice.status).toBe("ready_for_three_way_match");
  });
});
