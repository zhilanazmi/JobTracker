/**
 * Avatar inisial ala FinFlow: kotak membulat 16px, fill emerald dengan
 * teks gelap onbright agar kontrasnya lolos AA di kedua mode.
 */
export function Avatar({ initials, size = 40 }: { initials: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[16px] border border-line bg-emerald font-bold text-onbright shadow-soft-sm"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      role="img"
      aria-label={`Avatar ${initials}`}
    >
      {initials}
    </span>
  );
}
