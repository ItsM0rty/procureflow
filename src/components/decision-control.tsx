"use client";

import { useState } from "react";
import type { Decision } from "@/lib/order";

interface Props {
  id: string;
  label: string;
  decision?: Decision;
  onDecide: (decision: Decision | null) => void;
}

const button = "h-10 border border-body/50 bg-white px-4 font-semibold transition-colors hover:border-ink max-sm:h-11";

/** Return it to the supplier, or accept it and say why. */
export function DecisionControl({ id, label, decision, onDecide }: Props) {
  const [writing, setWriting] = useState(false);
  const [reason, setReason] = useState("");

  if (decision) {
    return (
      <p className="flex min-w-0 flex-wrap items-center gap-x-3">
        <span className="min-w-0 break-words">{decision.action === "return" ? "Sent back" : `Accepted: ${decision.reason}`}</span>
        <button onClick={() => onDecide(null)} aria-label={`Undo decision on ${label}`} className="h-10 font-semibold underline underline-offset-4 max-sm:h-11">
          Undo
        </button>
      </p>
    );
  }
  if (writing) {
    return (
      <form
        className="flex w-full flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason.trim()) return;
          onDecide({ action: "accept", reason: reason.trim() });
          setWriting(false);
        }}
      >
        <input
          id={`reason-${id}`}
          name="reason"
          aria-label={`Reason for accepting ${label}`}
          placeholder="Reason, e.g. agreed by phone…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setWriting(false)}
          required
          autoFocus
          autoComplete="off"
          className="h-10 min-w-0 grow border border-body/60 bg-white px-3 placeholder:text-body max-sm:h-11"
        />
        <button className="h-10 bg-petrol px-4 font-semibold text-white hover:bg-deep max-sm:h-11">Accept</button>
        <button type="button" onClick={() => setWriting(false)} className="h-10 px-2 font-semibold underline underline-offset-4 max-sm:h-11">
          Cancel
        </button>
      </form>
    );
  }
  return (
    <div className="flex gap-2">
      <button onClick={() => onDecide({ action: "return", reason: "" })} aria-label={`Return to supplier: ${label}`} className={button}>
        Send back
      </button>
      <button onClick={() => setWriting(true)} aria-label={`Accept: ${label}`} className={button}>
        Accept anyway
      </button>
    </div>
  );
}
