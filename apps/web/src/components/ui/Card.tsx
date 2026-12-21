import type { ReactNode } from "react";

/** Soft card FinFlow: radius 28, border line tipis, shadow lembut. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`soft-card p-card ${className}`}>{children}</div>;
}

/** Judul seksi dalam kartu: h2 22/700. */
export function CardTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`text-[22px] font-bold text-text-primary ${className}`}>{children}</h2>;
}
