"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { plantFake } from "@/data/planted";
import { factFinder } from "@/lib/check";
import { buildOrder, needsDecision, undecided, type Decision, type Decisions } from "@/lib/order";
import { runPipeline, type Run } from "@/lib/pipeline";
import { tellStory, traceFact } from "@/lib/story";
import type { CaseDocs, DocKind, Fact, Mode, RunHistory } from "@/lib/types";
import type { VerifiedFact } from "@/lib/verify";
import { ApprovalBar } from "./approval-bar";
import { CheckTable } from "./check-table";
import { DocumentPanel } from "./document-panel";
import { Hero } from "./hero";
import { How, type Way } from "./how";
import { Icon } from "./icon";

interface Props {
  cases: CaseDocs[];
  facts: Record<Mode, Record<string, Fact[]>>;
  history: RunHistory;
}

/** Opens on the value that disagrees, or the first line's price when nothing does. */
function firstFact(run: Run): VerifiedFact | null {
  const off = run.rows.flatMap((r) => (r.id.endsWith("quantity") ? [] : Object.values(r.cells))).find((c) => c.off);
  return off?.fact ?? factFinder(run.verified)("invoice", "unit_price", 1) ?? null;
}

export function Workbench({ cases, facts, history }: Props) {
  const [caseId, setCaseId] = useState(cases[0].id);
  const [way, setWay] = useState<Way>("strict");
  const [decisions, setDecisions] = useState<Decisions>({});
  const [picked, setPicked] = useState<VerifiedFact | null>(null);
  const [openDoc, setOpenDoc] = useState<DocKind | null>(null);
  const panel = useRef<HTMLElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);

  const current = cases.find((c) => c.id === caseId)!;
  const mode: Mode = way === "naive" ? "naive" : "strict";
  const strict = useMemo(() => runPipeline(facts.strict[caseId], current.docs, "strict"), [facts, caseId, current]);
  const run = useMemo(() => {
    if (way === "strict") return strict;
    return way === "fake"
      ? runPipeline(plantFake(facts.strict[caseId], caseId), current.docs, "strict")
      : runPipeline(facts.naive[caseId], current.docs, "naive");
  }, [facts, way, caseId, current, strict]);
  const tallies = useMemo(
    () => Object.fromEntries(cases.map((c) => [c.id, runPipeline(facts.strict[c.id], c.docs, "strict").counts])),
    [cases, facts],
  );

  const selected = picked ?? firstFact(run);
  const names = Object.fromEntries(
    run.verified.filter((f) => f.doc === "rfq" && f.field === "description").map((f) => [f.item, String(f.value)]),
  );
  const open = undecided(run.rows, decisions);
  const story = useMemo(() => tellStory(strict, current), [strict, current]);
  const trace = useMemo(() => traceFact(run, strict), [run, strict]);

  // Results change with any of these, so earlier picks and decisions no longer apply.
  const show = (next: { caseId?: string; way?: Way }) => {
    const to = { caseId: next.caseId ?? caseId, way: next.way ?? "strict" };
    setCaseId(to.caseId);
    setWay(to.way);
    setDecisions({});
    setPicked(null);
    setOpenDoc(null);
    const q = new URLSearchParams({ case: to.caseId, mode: to.way });
    window.history.replaceState(null, "", `?${q}`);
  };

  // A link can open a given case and mode: ?case=math-gst&mode=strict
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (cases.some((c) => c.id === q.get("case"))) setCaseId(q.get("case")!);
    const w = q.get("mode");
    if (w === "naive" || w === "fake") setWay(w);
  }, [cases]);

  const select = (fact: VerifiedFact, from: HTMLElement) => {
    setPicked(fact);
    setOpenDoc(fact.doc);
    cameFrom.current = from;
    if (window.matchMedia("(max-width: 1023px)").matches) panel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const back = () => {
    const to = cameFrom.current ?? table.current;
    to?.scrollIntoView({ behavior: "smooth", block: "center" });
    cameFrom.current?.focus({ preventScroll: true });
  };
  const decide = (id: string, d: Decision | null) =>
    setDecisions((all) => {
      const next = { ...all };
      if (d) next[id] = d;
      else delete next[id];
      return next;
    });
  const nextOpen = () => {
    const el = table.current?.querySelector<HTMLElement>(`[aria-label="Return to supplier: ${open[0].label}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className="on-petrol bg-petrol text-white">
        <header className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-6 gap-y-2 px-4 pt-3 sm:px-6">
          <p className="wide text-[17px] font-bold" translate="no">
            ProcureFlow <span className="font-medium">Verifier</span>
          </p>
          <p className="text-white/85">Checks a supplier’s bill before you pay it</p>
          <nav aria-label="Examples" className="ml-auto flex max-lg:ml-0 max-lg:w-full">
            {cases.map((c) => {
              const on = c.id === caseId;
              const wrong = tallies[c.id].FLAG > 0;
              return (
                <button
                  key={c.id}
                  onClick={() => show({ caseId: c.id })}
                  aria-pressed={on}
                  className={`flex h-11 items-center gap-1.5 border-b-4 px-3 font-semibold transition-colors max-sm:grow max-sm:justify-center max-sm:px-1 max-sm:text-[15px] ${on ? "border-canary" : "border-transparent text-white/75 hover:text-white"}`}
                >
                  <Icon name={wrong ? "cross" : "PASS"} className={`size-4 max-sm:hidden ${wrong ? "text-coral" : "text-canary"}`} />
                  {c.label}
                </button>
              );
            })}
          </nav>
        </header>
        <Hero story={story} info={current} />
      </div>

      <How trace={trace} way={way} onWay={(w) => show({ way: w })} runs={caseId === "unit-trap" && way !== "fake" ? history[way] : null} />

      <main>
        <div className="mx-auto max-w-[84rem] px-4 pt-12 pb-10 sm:px-6">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 className="wide text-3xl/[1.1] font-bold sm:text-4xl/[1.1]">All {run.rows.length} checks</h2>
            <p className="text-lg text-body">Pick any number to see where it’s written</p>
          </div>
          <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,34.5rem)]">
            <div ref={table} className="min-w-0">
              <CheckTable
                key={`${caseId}-${way}`}
                rows={run.rows}
                names={names}
                selected={selected}
                onSelect={select}
                decisions={decisions}
                onDecide={decide}
              />
            </div>
            <div className="min-w-0 lg:sticky lg:top-4">
              <DocumentPanel
                docs={current.docs}
                open={openDoc ?? selected?.doc ?? "invoice"}
                onOpen={setOpenDoc}
                fact={selected}
                onBack={back}
                panelRef={panel}
              />
            </div>
          </div>
        </div>
        <ApprovalBar
          total={run.rows.filter(needsDecision).length}
          open={open.length}
          onNext={nextOpen}
          onReturnAll={() =>
            setDecisions((all) => ({ ...all, ...Object.fromEntries(open.map((r) => [r.id, { action: "return" as const, reason: "" }])) }))
          }
          order={() => buildOrder(current, run, decisions, mode)}
        />
      </main>

      <footer className="bg-petrol text-white">
        <div className="mx-auto max-w-[84rem] px-4 py-10 sm:px-6">
          <p className="max-w-[62ch] text-lg">
            <b>Engineering POV:</b> the AI should return the exact words and units it sees. Code should own conversion, math and matching. If the
            AI converts first, every later check can pass on a number nobody wrote.
          </p>
          <p className="mt-6 text-white/80">Independent concept for ProcureFlow. Companies and documents are made up. AI answers are saved Claude Haiku runs.</p>
        </div>
      </footer>
    </>
  );
}
