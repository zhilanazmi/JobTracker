/**
 * Tracker Umami self-host (analytics.zhillanazmi.id) untuk statistik
 * pengunjung agregat, terutama sumber kunjungan (referrer dan UTM,
 * misalnya LinkedIn vs Instagram).
 *
 * Website ID bersifat publik (tampil di HTML untuk semua pengunjung),
 * bukan rahasia. ID didapat dari dashboard Umami setelah website
 * jobtracker.zhillanazmi.id ditambahkan, lalu diset saat build web
 * di VPS lewat VITE_UMAMI_WEBSITE_ID. Lihat docs/DEPLOY-UMAMI.md.
 *
 * Kalau ID belum diset, tidak ada script yang dimuat sama sekali,
 * jadi dev lokal dan build sebelum Umami siap tidak terpengaruh.
 */
export function loadUmami(): void {
  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim();
  if (!websiteId) return;

  const host = (
    import.meta.env.VITE_UMAMI_HOST?.trim() || "https://analytics.zhillanazmi.id"
  ).replace(/\/$/, "");

  const script = document.createElement("script");
  script.defer = true;
  script.src = `${host}/script.js`;
  script.dataset.websiteId = websiteId;
  document.head.appendChild(script);
}
