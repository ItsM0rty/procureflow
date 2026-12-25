import type { Status } from "@/lib/check";
import { Icon } from "./icon";

const STYLE: Record<Status, string> = {
  PASS: "text-pass",
  FLAG: "bg-flag px-2 text-white",
  NOT_RUN: "border border-dashed border-body px-2 text-body",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 text-xs font-bold whitespace-nowrap ${STYLE[status]}`}>
      <Icon name={status} className="size-3.5" />
      {status}
    </span>
  );
}
