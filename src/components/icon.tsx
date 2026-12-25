import type { Status } from "@/lib/check";

const PATHS = {
  PASS: "M3.5 8.5l3 3 6-7",
  FLAG: "M8 3v6M8 12.5v.1",
  NOT_RUN: "M4 8h8",
  cross: "M4 4l8 8M12 4l-8 8",
  down: "M4 6l4 4 4-4",
  next: "M6 3.5L10.5 8 6 12.5",
};

export function Icon({ name, className = "size-4" }: { name: Status | keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
