/**
 * StatusBadge pill soft Mint Money: fill soft, teks deep yang lolos AA.
 * Offering/diterima emerald, proses dan interview lime-soft, ditolak
 * coral-soft. Pemetaan bisa dioverride warnaToken dari option_lists.
 */
const TOKEN_CLASS: Record<string, string> = {
  success: "bg-success-soft text-success-text",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-danger-soft text-danger-text",
  info: "bg-info-soft text-info-text",
  neutral: "bg-neutral-soft text-neutral-text",
  accent: "bg-accent-soft text-accent-text",
};

const DEFAULT_TOKEN: Record<string, string> = {
  Wishlist: "neutral",
  "Mau Apply": "info",
  Applied: "info",
  "Screening HR": "info",
  "Tes/Assignment": "warning",
  "Interview User": "warning",
  "Interview Akhir": "warning",
  Offering: "success",
  Diterima: "success",
  Ditolak: "danger",
  Ghosting: "neutral",
  // prioritas
  Tinggi: "danger",
  Sedang: "warning",
  Rendah: "neutral",
};

export function StatusBadge({
  label,
  warnaToken,
}: {
  label: string;
  warnaToken?: string | null;
}) {
  const token = warnaToken ?? DEFAULT_TOKEN[label] ?? "neutral";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-pill border border-line px-3 py-1 text-xs font-bold ${TOKEN_CLASS[token] ?? TOKEN_CLASS.neutral}`}
    >
      {label}
    </span>
  );
}
