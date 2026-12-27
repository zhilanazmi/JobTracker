// Dijalankan sebagai postinstall agar Prisma client selalu mengikuti
// schema.prisma yang sedang aktif. Tanpa ini, pindah branch yang mengubah
// skema lalu pnpm install bisa menyisakan client lama dan API gagal saat
// runtime dengan error seperti "Unknown argument `googleId`".
//
// Generate tidak boleh menggagalkan instalasi: pada instalasi produksi
// (--prod) Prisma CLI tidak terpasang karena ia devDependency, dan di
// jaringan terbatas unduhan engine Prisma bisa gagal padahal client yang
// ada masih valid. Keduanya cukup diperingatkan dengan perintah manualnya.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const apiDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const binDir = join(apiDir, "node_modules", ".bin");
const prismaBin = ["prisma", "prisma.cmd", "prisma.ps1"]
  .map((name) => join(binDir, name))
  .find((path) => existsSync(path));

if (!prismaBin) {
  console.warn(
    "Prisma CLI tidak ditemukan, generate client dilewati. " +
      "Jalankan `pnpm --filter @jam/api db:generate` setelah devDependency terpasang.",
  );
  process.exit(0);
}

const result = spawnSync(prismaBin, ["generate"], {
  cwd: apiDir,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.status !== 0) {
  console.warn(
    "Prisma generate gagal, instalasi dilanjutkan. Client bisa basi; " +
      "jalankan `pnpm --filter @jam/api db:generate` secara manual.",
  );
}
process.exit(0);
