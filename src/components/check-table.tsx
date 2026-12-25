"use client";

import { useState } from "react";
import type { CheckRow } from "@/lib/check";
import { DOC_LABELS, prose, showFact } from "@/lib/format";
import { needsDecision, type Decision, type Decisions } from "@/lib/order";
import type { DocKind } from "@/lib/types";
import type { VerifiedFact } from "@/lib/verify";
import { DecisionControl } from "./decision-control";
import { Icon } from "./icon";
import { StatusBadge } from "./status-badge";

interface Props {
  rows: CheckRow[];
  names: Record<number, string>;
  selected: VerifiedFact | null;
  onSelect: (fact: VerifiedFact, from: HTMLElement) => void;
  decisions: Decisions;
  onDecide: (id: string, decision: Decision | null) => void;
}

const PLAIN: Record<DocKind, string> = { rfq: "You asked", quote: "They offered", invoice: "They billed" };
const DOCS = Object.keys(DOC_LABELS) as DocKind[];

/** Problems are always visible. Whatever passed folds away behind its count. */
export function CheckTable({ rows, names, selected, onSelect, decisions, onDecide }: Props) {
  const flagged = (item: number | null) => rows.some((r) => r.item === item && r.status === "FLAG");
  const items = [...new Set(rows.map((r) => r.item))].sort((a, b) => Number(flagged(b)) - Number(flagged(a)));
  const [open, setOpen] = useState<(number | null)[]>(rows.some(needsDecision) ? [] : [items[0]]);
  const toggle = (item: number | null) => setOpen((o) => (o.includes(item) ? o.filter((i) => i !== item) : [...o, item]));

  return (
    <table className="w-full table-fixed border-collapse max-sm:block">
      <caption className="sr-only">Each value on the RFQ, quote and invoice, with the result of its check</caption>
      <colgroup className="max-sm:hidden">
        <col className="w-[20%]" />
        <col className="w-[20%]" />
        <col className="w-[21%]" />
        <col className="w-[21%]" />
        <col className="w-[18%]" />
      </colgroup>
      <thead className="max-sm:sr-only">
        <tr className="border-b-2 border-ink text-left">
          <th scope="col">
            <span className="sr-only">Check</span>
          </th>
          {DOCS.map((d) => (
            <th key={d} scope="col" className="px-2 pb-2 font-semibold">
              {PLAIN[d]} <span className="block text-sm font-normal text-body">{DOC_LABELS[d]}</span>
            </th>
          ))}
          <th scope="col">
            <span className="sr-only">Result</span>
          </th>
        </tr>
      </thead>
      {items.map((item) => {
        const group = rows.filter((r) => r.item === item);
        const passed = group.filter((r) => r.status === "PASS").length;
        const expanded = open.includes(item);
        return (
          <tbody key={item ?? "document"} className="border-b border-line max-sm:block">
            <tr className="max-sm:block">
              <th scope="colgroup" colSpan={5} className="p-0 text-left max-sm:block">
                <div className="flex min-h-13 items-center justify-between gap-3">
                  <span className="min-w-0 text-[17px]/6 font-semibold">{item === null ? "Totals and dates" : (names[item] ?? `Line ${item}`)}</span>
                  {passed > 0 && (
                    <button
                      onClick={() => toggle(item)}
                      aria-expanded={expanded}
                      className="flex h-11 shrink-0 items-center gap-1.5 pl-3 text-[15px] font-semibold text-pass hover:underline hover:underline-offset-4"
                    >
                      <Icon name="PASS" className="size-3.5" />
                      {passed} passed
                      <Icon name="down" className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>
              </th>
            </tr>
            {group
              .filter((r) => expanded || needsDecision(r))
              .flatMap((row) => {
                const bad = row.status === "FLAG";
                const main = (
                  <tr
                    key={row.id}
                    className={`max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:pt-2 ${bad ? "bg-flag-wash" : needsDecision(row) ? "bg-wash" : ""}`}
                  >
                    <th scope="row" className="py-2.5 pr-2 pl-3 text-left align-top font-normal text-body">
                      {row.label}
                    </th>
                    {DOCS.map((doc) => {
                      const cell = row.cells[doc];
                      const active = cell && selected === cell.fact;
                      return (
                        <td key={doc} className={`p-0 align-top max-sm:col-span-2 ${cell ? "" : "max-sm:hidden"}`}>
                          {cell && (
                            <button
                              onClick={(e) => onSelect(cell.fact, e.currentTarget)}
                              aria-pressed={active}
                              className={`flex min-h-11 w-full flex-col px-2 py-2.5 text-left tabular-nums transition-colors max-sm:flex-row max-sm:justify-between max-sm:px-3 ${
                                active ? "bg-canary" : bad ? "hover:bg-white" : "hover:bg-wash"
                              }`}
                            >
                              <span className="text-body sm:hidden">{PLAIN[doc]}</span>
                              <span className="max-sm:text-right">
                                <span className={`block break-words ${cell.off && !active ? "font-bold text-flag" : "font-semibold"}`}>{showFact(cell.fact)}</span>
                                {cell.derived && <span className={`block text-sm ${active ? "text-ink" : "text-body"}`}>{cell.derived.startsWith("at ") ? cell.derived : `= ${cell.derived.replace(" per ", "/")}`}</span>}
                              </span>
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pr-3 text-right align-top max-sm:col-start-2 max-sm:row-start-1">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                );
                if (!needsDecision(row)) return [main];
                return [
                  main,
                  <tr key={`${row.id}-decide`} className={`border-b-4 border-white max-sm:block ${bad ? "bg-flag-wash" : "bg-wash"}`}>
                    <td colSpan={5} className="px-3 pb-3 max-sm:block">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <p className={`text-lg font-bold ${bad ? "text-flag" : "text-ink"}`}>{prose(row.short)}</p>
                        <DecisionControl id={row.id} label={row.label} decision={decisions[row.id]} onDecide={(d) => onDecide(row.id, d)} />
                      </div>
                    </td>
                  </tr>,
                ];
              })}
          </tbody>
        );
      })}
    </table>
  );
}
