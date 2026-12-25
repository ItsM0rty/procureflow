import { readdirSync, readFileSync } from "node:fs";
import { CASES } from "../src/data/documents.ts";
import { factsFrom, type Recording } from "../src/data/recordings.ts";
import { runPipeline } from "../src/lib/pipeline.ts";
import type { Mode } from "../src/lib/types.ts";

/** What each saved run concluded about the bolt price in the unit trap: caught (FLAG), missed (PASS) or not run. */
export function summarise() {
  const trap = CASES[0];
  const of = (mode: Mode) =>
    readdirSync("recordings")
      .filter((f) => f.startsWith(`${mode}-`))
      .map((f) => JSON.parse(readFileSync(`recordings/${f}`, "utf8")) as Recording)
      .sort((a, b) => a.meta.run - b.meta.run)
      .map((r) => ({
        run: r.meta.run,
        price: runPipeline(factsFrom(r, trap.id), trap.docs, mode).rows.find((row) => row.id === "1-price")!.status,
      }));
  return { strict: of("strict"), naive: of("naive") };
}
