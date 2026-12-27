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

```bash
DATABASE_URL="mysql://jam:jampass@localhost:3306/jam"
JWT_SECRET="ganti-dengan-rahasia-acak-panjang"
WEB_ORIGIN="http://localhost:5173"

# Login dengan Google (opsional; tanpa ini tombolnya menampilkan pesan belum aktif).
# Redirect URI harus persis sama dengan yang didaftarkan di Google Cloud Console
# untuk lingkungan tersebut (lokal lewat proxy Vite, produksi domain publik).
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://localhost:5173/api/auth/google/callback"
```

Buka `http://localhost:5173`, **Register** akun baru — data contoh otomatis terisi (21 portal, 16 lamaran, dokumen, kontak, dst.) dengan tanggal relatif terhadap hari ini.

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
