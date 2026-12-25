// Works out how often each prompt catches the unit trap, from the saved runs.
//   node scripts/summarise.mts
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { summarise } from "./summary.mts";

writeFileSync("src/data/runs.json", JSON.stringify(summarise(), null, 2) + "\n");
console.log(readFileSync("src/data/runs.json", "utf8"), readdirSync("recordings").length, "recordings");
