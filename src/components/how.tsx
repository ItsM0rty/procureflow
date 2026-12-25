import type { ReactNode } from "react";
import type { Trace } from "@/lib/story";
import type { RunHistory } from "@/lib/types";
import { Icon } from "./icon";
import { StatusBadge } from "./status-badge";

export type Way = "strict" | "naive" | "fake";

const WAYS: { id: Way; name: string; title: string }[] = [
  { id: "strict", name: "copies exactly", title: "Strict prompt: extract, then check" },
  { id: "naive", name: "tidies the units", title: "Naive prompt: use standard units" },
  { id: "fake", name: "makes one up", title: "Plant a quote that isn’t on the page" },
];
const PAPER = { rfq: "request", quote: "offer", invoice: "bill" } as const;

function Step({ who, title, tone = "", children }: { who: string; title: string; tone?: string; children: ReactNode }) {
  return (
    <li className={`relative flex flex-col gap-3 p-5 ${tone || "bg-white"}`}>
      <p className="text-body">
        <b className="text-ink">{who}</b> {title}
      </p>
      <div className="mt-auto sm:min-h-16">{children}</div>
      <Icon name="next" className="absolute top-1/2 -right-[1.15rem] z-1 hidden size-5 -translate-y-1/2 text-petrol lg:block" />
    </li>
  );
}

interface Props {
  trace: Trace;
  way: Way;
  onWay: (way: Way) => void;
  /** Ten recorded runs, for the case that has them. */
  runs: RunHistory["strict"] | null;
}

/** Follows the one number that matters from the bill to the check. */
export function How({ trace, way, onWay, runs }: Props) {
  const { doc, line, printed, wrote, changed, result, missed } = trace;
  const paper = PAPER[doc];
  const bad = "bg-flag-wash";
  const caught = runs?.filter((r) => r.price === "FLAG").length ?? 0;
  const outcome = !result ? `Rejected. It isn’t on the ${paper}.` : missed ? "Missed. You would overpay." : result.status === "FLAG" ? "Caught before you pay" : "It matches";

  return (
    <section className="bg-wash" aria-labelledby="how">
      <div className="mx-auto max-w-[84rem] px-4 py-12 sm:px-6">
        <h2 id="how" className="wide text-3xl/[1.1] font-bold sm:text-4xl/[1.1]">
          How it’s checked
        </h2>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span id="way" className="text-lg">
            See what happens if the AI
          </span>
          <div role="group" aria-labelledby="way" className="flex bg-white p-1 max-sm:w-full">
            {WAYS.map((w) => (
              <button
                key={w.id}
                onClick={() => onWay(w.id)}
                aria-pressed={way === w.id}
                title={w.title}
                className={`h-11 px-4 font-semibold transition-colors max-sm:grow max-sm:px-1 max-sm:text-sm ${way === w.id ? "bg-petrol text-white" : "text-body hover:text-ink"}`}
              >
                {w.name}
              </button>
            ))}
          </div>
        </div>

        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4 [&>li:last-child>svg:last-child]:hidden">
          <Step who={`The ${paper}`} title="says">
            <p className="font-paper text-xl">
              <mark className="bg-canary px-1.5 py-1 text-ink">{printed}</mark>
            </p>
          </Step>
          <Step who="AI" title="writes down" tone={changed ? bad : ""}>
            <p className={`text-2xl font-bold break-words ${changed ? "text-flag" : ""}`}>{wrote}</p>
            {changed && <p className="mt-1 text-flag">{result ? "Changed the unit" : "Made up"}</p>}
          </Step>
          <Step who="Code" title={`looks for it on the ${paper}`} tone={line ? "" : bad}>
            <p className={`flex items-center gap-2 text-2xl font-bold ${line ? "" : "text-flag"}`}>
              {line ? <Icon name="PASS" className="size-6 text-pass" /> : <Icon name="cross" className="size-6" />}
              {line ? `Line ${line}` : "Not there"}
            </p>
          </Step>
          <Step who="Code" title={result?.offered || !result ? "compares it to the offer" : "redoes the math"} tone={result && (result.status === "FLAG" || missed) ? bad : ""}>
            {result ? (
              <>
                <p className={`text-2xl/7 font-bold ${result.status === "FLAG" || missed ? "text-flag" : ""}`}>{result.text}</p>
                {result.offered && <p className="mt-1 text-body">Offered: {result.offered}</p>}
              </>
            ) : (
              <p className="text-2xl font-bold text-body">Skipped</p>
            )}
          </Step>
        </ol>

        <div aria-live="polite" className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
          <p className={`flex items-center gap-3 text-2xl font-bold ${missed ? "text-flag" : ""}`}>
            {result && !missed && <StatusBadge status={result.status} />}
            {outcome}
          </p>
          {runs && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" title="Saved Claude Haiku runs">
              <span className="flex gap-1" aria-hidden>
                {runs.map((r) => (
                  <span key={r.run} className={`grid size-7 place-items-center text-white ${r.price === "FLAG" ? "bg-pass" : "bg-flag"}`}>
                    <Icon name={r.price === "FLAG" ? "PASS" : "cross"} className="size-4" />
                  </span>
                ))}
              </span>
              <span className="text-lg font-semibold">
                {way === "naive" ? `Missed in ${runs.length - caught}` : `Caught in ${caught}`} of {runs.length} real AI runs
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
