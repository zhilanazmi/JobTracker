import type { ReactNode } from "react";

/** Label pill lembut; state aktif memakai lime-soft seperti FinFlow. */
export function Chip({
  children,
  active = false,
  interactive = false,
}: {
  children: ReactNode;
  active?: boolean;
  interactive?: boolean;
}) {
  return (
    <span
      className={`inline-flex ${interactive ? "min-h-11" : "min-h-9"} items-center rounded-pill border border-line px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
        active ? "bg-lime-soft text-accent-text" : "bg-surface text-text-secondary"
      } ${interactive && !active ? "group-hover:bg-surface-sunken group-hover:text-text-primary" : ""}`}
    >
      {children}
    </span>
  );
}
