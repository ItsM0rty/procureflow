import { Workbench } from "@/components/workbench";
import { CASES } from "@/data/documents";
import { factsFrom, type Recording } from "@/data/recordings";
import runs from "@/data/runs.json";
import type { RunHistory } from "@/lib/types";
import naive from "../../recordings/naive-4.json";
import strict from "../../recordings/strict-1.json";

// Static page. The model's answers are saved recordings; the verifier and the checks run in the browser.
export default function Page() {
  const load = (r: Recording) => Object.fromEntries(CASES.map((c) => [c.id, factsFrom(r, c.id)]));
  return (
    <Workbench cases={CASES} facts={{ strict: load(strict), naive: load(naive) }} history={runs as RunHistory} />
  );
}
