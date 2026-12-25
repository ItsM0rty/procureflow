import type { RefObject } from "react";
import { DOC_LABELS, showFact } from "@/lib/format";
import type { CaseDocs, DocKind } from "@/lib/types";
import { unitWasChanged } from "@/lib/units";
import { valueIsPrinted, type VerifiedFact } from "@/lib/verify";
import { Icon } from "./icon";

interface Props {
  docs: CaseDocs["docs"];
  open: DocKind;
  onOpen: (doc: DocKind) => void;
  fact: VerifiedFact | null;
  onBack: () => void;
  panelRef: RefObject<HTMLElement | null>;
}

/** The supplier's document as received, with the selected quote marked on it. */
export function DocumentPanel({ docs, open, onOpen, fact, onBack, panelRef }: Props) {
  const shown = fact?.doc === open ? fact : null;
  const changed = shown !== null && (!valueIsPrinted(shown) || unitWasChanged(shown.raw_unit, shown.exact_quote));

  return (
    <section ref={panelRef} aria-label="Source document" className="flex scroll-mt-4 flex-col bg-wash lg:max-h-[calc(100dvh-7rem)]">
      <div className="flex shrink-0 items-center px-3 pt-2">
        {(Object.keys(DOC_LABELS) as DocKind[]).map((doc) => (
          <button
            key={doc}
            onClick={() => onOpen(doc)}
            aria-pressed={open === doc}
            className={`h-11 px-4 font-semibold transition-colors ${open === doc ? "bg-white" : "text-body hover:text-ink"}`}
          >
            {DOC_LABELS[doc]}
          </button>
        ))}
        <button onClick={onBack} className="ml-auto h-11 px-2 font-semibold underline underline-offset-4 lg:hidden">
          Back
        </button>
      </div>

      <div className="mx-3 overflow-auto bg-white" tabIndex={0} role="region" aria-label={`${DOC_LABELS[open]} text`}>
        <div className="min-w-max py-5 pr-4 font-paper text-[13px]/[21px]">
          {docs[open].split("\n").map((text, i) => {
            const hit = shown?.line === i + 1 ? shown : null;
            const end = hit ? hit.start + hit.exact_quote.length : 0;
            return (
              <div key={i} className="flex">
                <span aria-hidden className={`w-8 shrink-0 pr-2.5 text-right select-none ${hit ? "" : "text-body"}`}>
                  {i + 1}
                </span>
                <span className="whitespace-pre">
                  {hit ? (
                    <>
                      {text.slice(0, hit.start)}
                      <mark key={`${open}-${hit.line}-${hit.start}-${end}`} className="marker">
                        {text.slice(hit.start, end)}
                      </mark>
                      {text.slice(end)}
                    </>
                  ) : (
                    text || " "
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p aria-live="polite" className="flex min-h-14 shrink-0 items-center gap-2 px-4 py-3 font-semibold">
        {changed ? (
          <span className="text-flag">
            AI returned {showFact(shown)}. The page says {shown.exact_quote.replace(/\s+/g, " ")}.
          </span>
        ) : shown ? (
          <>
            <Icon name="PASS" className="size-4 text-pass" />
            Found on line {shown.line}
          </>
        ) : (
          <span className="font-normal text-body">Pick a number to see its source</span>
        )}
      </p>
    </section>
  );
}
