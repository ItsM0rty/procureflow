// Records real model answers so the demo runs without an API key.
//   node scripts/record.mts <strict|naive> <run number>
// Uses the Claude Code CLI with its tools switched off.
//
// strict: one call per document, so the model reading the invoice never sees the quote.
// naive:  one call for the whole file, the way a quick first version usually does it.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CASES } from "../src/data/documents.ts";
import type { CaseDocs, DocKind } from "../src/lib/types.ts";
import { inputHash } from "./hash.mts";

const mode = process.argv[2] === "naive" ? "naive" : "strict";
const run = Number(process.argv[3] ?? 1);
const model = "haiku";
const prompt = readFileSync(`prompts/${mode}.md`, "utf8");
const KINDS: DocKind[] = ["rfq", "quote", "invoice"];

function ask(text: string) {
  return new Promise<object[]>((resolve, reject) => {
    const args = ["-p", "--model", model, "--tools", '""', "--strict-mcp-config", "--setting-sources", '""'];
    const p = spawn("claude", args, { shell: true, cwd: process.env.TEMP });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      if (code !== 0) return reject(new Error(err || out));
      resolve(JSON.parse(out.slice(out.indexOf("["), out.lastIndexOf("]") + 1)));
    });
    p.stdin.end(text);
  });
}

const numbered = (doc: string) =>
  doc
    .split("\n")
    .map((l, i) => `L${i + 1}: ${l}`)
    .join("\n");

async function extract(c: CaseDocs) {
  if (mode === "naive") {
    return ask(`${prompt}\n${KINDS.map((k) => `=== ${k} ===\n${numbered(c.docs[k])}`).join("\n\n")}`);
  }
  const perDoc = await Promise.all(
    KINDS.map(async (doc) => (await ask(`${prompt}\nDocument:\n${numbered(c.docs[doc])}`)).map((f) => ({ doc, ...f }))),
  );
  return perDoc.flat();
}

const facts = Object.fromEntries(await Promise.all(CASES.map(async (c) => [c.id, await extract(c)] as const)));
mkdirSync("recordings", { recursive: true });
const lines = Object.entries(facts).map(([id, fs]) => `  "${id}": [\n${fs.map((f) => "    " + JSON.stringify(f)).join(",\n")}\n  ]`);
const meta = { mode, run, model, recorded: new Date().toISOString().slice(0, 10), input_sha256: inputHash(mode) };
writeFileSync(`recordings/${mode}-${run}.json`, `{\n "meta": ${JSON.stringify(meta)},\n "facts": {\n${lines.join(",\n")}\n }\n}\n`);
console.log(
  mode,
  run,
  Object.values(facts)
    .map((f) => f.length)
    .join(" "),
);
