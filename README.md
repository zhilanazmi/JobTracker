# Job Application Manager

Web app multi-user untuk melacak lamaran kerja — versi web dari workbook job-hunting 11 halaman. Tema **claymorphism** (desain token dari `design/job-manager.pen`), data nyata di **MySQL 8**.

## Prasyarat

- **Node.js 22+** & **pnpm 10+**
- **MySQL 8** lokal (tanpa Docker). Contoh: Laragon (`C:\laragon\bin\mysql\mysql-8.0.30-winx64`), XAMPP, atau installer resmi MySQL.

## Setup

```bash
# 1. Siapkan database (sekali, sebagai root MySQL)
CREATE DATABASE jam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE jam_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'jam'@'localhost' IDENTIFIED BY 'jampass';
GRANT ALL PRIVILEGES ON *.* TO 'jam'@'localhost';   -- butuh global utk shadow DB Prisma
FLUSH PRIVILEGES;

# 2. Install & migrasi
pnpm i                # postinstall apps/api menjalankan prisma generate
pnpm db:migrate        # prisma migrate dev (apps/api)

# 3. Jalankan
pnpm dev               # API :3000 + Web :5173 (proxy /api)
```

Pindah ke branch yang mengubah `schema.prisma` di clone yang sudah terinstall? Jalankan `pnpm i` lagi agar Prisma client di-generate ulang mengikuti skema branch itu, lalu terapkan migrasinya dengan `pnpm --filter @jam/api db:deploy`. Kalau API error `Unknown argument` untuk field yang jelas ada di skema, client-nya basi: jalankan `pnpm --filter @jam/api db:generate`, lalu restart API.

Variabel lingkungan API (di `apps/api/.env` untuk lokal, di environment server untuk produksi):

- `DATABASE_URL`: koneksi MySQL, contohnya `mysql://jam:jampass@localhost:3306/jam`.
- `JWT_SECRET`: rahasia acak minimal 32 karakter (di production API menolak boot bila lebih pendek), jangan pakai contoh dari mana pun. Buat dengan `openssl rand -hex 32`.
- `WEB_ORIGIN`: origin web, lokal `http://localhost:5173`, production wajib `https://...`. Mutasi API menolak request yang Origin-nya tidak persis sama dengan nilai ini.
- `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`: dari Google Cloud Console. Login Google opsional; tanpa keduanya tombolnya menampilkan pesan belum aktif.
- `GOOGLE_REDIRECT_URI`: harus persis sama dengan yang didaftarkan di Google Cloud Console untuk lingkungan tersebut, lokal `http://localhost:5173/api/auth/google/callback` (lewat proxy Vite), produksi `https://jobtracker.zhillanazmi.id/api/auth/google/callback`.

Buka `http://localhost:5173`, **Register** akun baru — data contoh otomatis terisi (1 per kategori: portal, lamaran, dokumen, kontak, dst.) dengan tanggal relatif terhadap hari ini.

## Struktur

```
apps/web        React 19 + TypeScript + Vite + Tailwind v4 + React Router
apps/api        Node 22 + Hono + Prisma → MySQL 8
packages/shared Skema Zod + aturan bisnis (dipakai web & api)
design/         job-manager.pen (read-only, sumber token visual)
docs/           PRD, DESIGN_INVENTORY, DECISIONS, API, screenshots/
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Jalankan API + Web bersamaan |
| `pnpm test` | Unit test aturan bisnis + integration test (DB `jam_test`) |
| `pnpm db:migrate` | Migrasi Prisma (dev) |
| `pnpm db:seed` | Seed demo |
| `pnpm build` | Build semua package |

## Halaman

Dashboard · Panduan · Setup · Portal Job · Job Tracker (tabel/kanban/drawer) · Dokumen & Drive · Kontak & Networking · Upskill · Bank Interview (+ Mode Latihan) · Riset Gaji · Perbandingan Offer

Detail perilaku: lihat `CLAUDE.md` dan `docs/PRD.md`.

## Statistik pengunjung (production)

Production memakai Cloudflare Web Analytics dengan automatic setup, jadi tidak ada token atau snippet beacon di kode. Statistiknya dilihat di dashboard Cloudflare, menu **Analytics & Logs > Web Analytics**. Automatic setup harus tetap aktif agar beacon disisipkan Cloudflare; CSP web (meta di `apps/web/index.html` dan header Nginx) mengizinkan `https://static.cloudflareinsights.com` di `script-src` dan `https://cloudflareinsights.com` di `connect-src` khusus untuk beacon itu. Statistiknya agregat dan tanpa cookie, seperti dijelaskan di halaman Privasi.

Selain itu production memakai Umami self-host di `analytics.zhillanazmi.id` untuk statistik sumber kunjungan yang presisi (referrer dan UTM, misalnya LinkedIn vs Instagram), tanpa cookie dan datanya di server sendiri. Tracker web hanya dimuat kalau `VITE_UMAMI_WEBSITE_ID` diset saat build; ID-nya publik dan didapat dari dashboard Umami setelah website ditambahkan. Panduan lengkapnya di `docs/DEPLOY-UMAMI.md`.
