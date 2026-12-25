// Prints what the pipeline makes of a recording: node scripts/show.mts strict 1
import { readFileSync } from "node:fs";
import { CASES } from "../src/data/documents.ts";
import { factsFrom } from "../src/data/recordings.ts";
import { runPipeline } from "../src/lib/pipeline.ts";

const mode = process.argv[2] === "naive" ? "naive" : "strict";
const recording = JSON.parse(readFileSync(`recordings/${mode}-${process.argv[3] ?? 1}.json`, "utf8"));
for (const c of CASES) {
  const run = runPipeline(factsFrom(recording, c.id), c.docs, mode);
  console.log(`\n${c.label} [${mode}] extracted ${run.extracted}, verified ${run.verified.length}, ${JSON.stringify(run.counts)}`);
  for (const d of run.dropped)
    console.log(`  dropped ${d.fact.doc} ${d.fact.item ?? ""} ${d.fact.field}: ${d.reason} ${JSON.stringify(d.fact.exact_quote)}`);
  for (const r of run.rows) console.log(`  ${r.status.padEnd(8)}${r.item ?? " "} ${r.label.padEnd(17)}${r.note}`);
}
