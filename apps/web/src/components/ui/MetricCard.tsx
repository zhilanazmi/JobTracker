import type { LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { staggerItem } from "@/lib/motion";

/** Kartu metrik soft card dengan chip ikon soft, seperti kartu ringkasan FinFlow. */
const SOFT_CLASS: Record<string, string> = {
  accent: "bg-accent-soft text-accent-text",
  success: "bg-success-soft text-success-text",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-danger-soft text-danger-text",
  info: "bg-info-soft text-info-text",
  neutral: "bg-neutral-soft text-neutral-text",
};

export interface MetricCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  iconColor?: keyof typeof SOFT_CLASS;
  delta?: { text: string; up: boolean; caption?: string } | null;
}

export function MetricCard({ label, value, icon: Icon, iconColor = "accent", delta }: MetricCardProps) {
  return (
    <motion.div variants={staggerItem} className="soft-card flex flex-col gap-3.5 p-card">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-text-secondary">{label}</span>
        <span className={`flex h-11 w-11 items-center justify-center rounded-[14px] border border-line ${SOFT_CLASS[iconColor]}`}>
          <Icon size={20} aria-hidden />
        </span>
      </div>
      <div className={`text-tabular font-extrabold leading-none text-text-primary ${value.length > 6 ? "text-[26px]" : "text-[40px]"}`}>{value}</div>
      {delta && (
        <div className="flex items-center gap-2">
          <span className={`rounded-pill border border-line px-2.5 py-0.5 text-xs font-semibold ${delta.up ? "bg-success-soft text-success-text" : "bg-danger-soft text-danger-text"}`}>
            {delta.up ? "↑" : "↓"} {delta.text}
          </span>
          {delta.caption && <span className="text-xs text-text-muted">{delta.caption}</span>}
        </div>
      )}
    </motion.div>
  );
}
