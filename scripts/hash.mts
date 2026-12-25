import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { CASES } from "../src/data/documents.ts";

/** Ties a recording to the exact prompt and documents it was made from. */
export function inputHash(mode: "strict" | "naive") {
  const prompt = readFileSync(`prompts/${mode}.md`, "utf8").replace(/\r\n/g, "\n");
  return createHash("sha256")
    .update(prompt + JSON.stringify(CASES.map((c) => c.docs)))
    .digest("hex");
}
