/**
 * URL dari data pengguna hanya boleh jadi href bila benar-benar
 * http(s). javascript:, data:, dan skema lain dikembalikan null
 * (ditampilkan sebagai teks), apa pun isi database-nya.
 */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}
