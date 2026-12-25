"use client";

import { useRef, useState } from "react";

interface Props {
  total: number;
  open: number;
  onReturnAll: () => void;
  onNext: () => void;
  order: () => { rfq_number: string | number | null };
}

/** Stays at the bottom of the screen while the checks are in view. The order can't be exported until every open check has a decision. */
export function ApprovalBar({ total, open, onReturnAll, onNext, order }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [json, setJson] = useState("");
  const [copied, setCopied] = useState(false);
  const [file, setFile] = useState("po.json");

  const show = () => {
    const o = order();
    setJson(JSON.stringify(o, null, 2));
    setFile(`PO-${o.rfq_number ?? "draft"}.json`);
    setCopied(false);
    dialog.current?.showModal();
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: file });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="sticky bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <div className="mr-auto flex items-center gap-3" aria-live="polite">
            {total > 0 && (
              <span className="flex gap-1 max-sm:hidden" aria-hidden>
                {Array.from({ length: total }, (_, i) => (
                  <span key={i} className={`h-5 w-2.5 ${i < total - open ? "bg-pass" : "bg-line"}`} />
                ))}
              </span>
            )}
            <span className="font-semibold tabular-nums">{total ? (
                <>
                  {total - open} of {total}
                  <span className="max-sm:sr-only"> decided</span>
                </>
              ) : (
                "Ready to approve"
              )}</span>
          </div>
          {open > 0 && (
            <>
              <button onClick={onNext} className="h-11 px-3 font-semibold underline underline-offset-4 max-sm:hidden">
                Next
              </button>
              <button onClick={onReturnAll} className="h-11 border border-body/50 px-4 font-semibold transition-colors hover:border-ink">
                Send all back
              </button>
            </>
          )}
          <button
            onClick={show}
            disabled={open > 0}
            className="h-11 bg-petrol px-6 font-bold text-white transition-colors hover:bg-deep disabled:bg-line disabled:text-body max-sm:px-4"
          >
            Approve order
          </button>
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="po-title"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-auto w-[min(46rem,calc(100vw-2rem))] overscroll-contain bg-white p-0 text-ink backdrop:bg-deep/75"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex flex-wrap items-center gap-2 px-5 py-4">
            <h2 id="po-title" className="wide mr-auto min-w-0 truncate text-xl font-bold">
              {file}
            </h2>
            <button
              onClick={() =>
                navigator.clipboard.writeText(json).then(
                  () => setCopied(true),
                  () => setCopied(false),
                )
              }
              className="h-11 border border-body/50 px-4 font-semibold hover:border-ink"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={download} className="h-11 bg-petrol px-4 font-bold text-white hover:bg-deep">
              Download
            </button>
            <button onClick={() => dialog.current?.close()} className="h-11 px-2 font-semibold underline underline-offset-4">
              Close
            </button>
          </div>
          <pre tabIndex={0} className="overflow-auto overscroll-contain bg-wash px-5 py-4 font-paper text-[13px]/5">
            {json}
          </pre>
        </div>
      </dialog>
    </>
  );
}
