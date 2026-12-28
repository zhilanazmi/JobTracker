import { serve } from "@hono/node-server";
import { app } from "./app";
import { isProduction } from "./security";

/**
 * Fail closed di production: konfigurasi keamanan yang hilang/lemah
 * menghentikan boot dengan pesan jelas, bukan jalan diam-diam.
 */
function validateEnv(): void {
  if (!isProduction()) return;
  const problems: string[] = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    problems.push("JWT_SECRET wajib ada dan minimal 32 karakter");
  }
  if (!process.env.WEB_ORIGIN?.startsWith("https://")) {
    problems.push("WEB_ORIGIN wajib https:// di production");
  }
  if (!process.env.DATABASE_URL) {
    problems.push("DATABASE_URL wajib ada");
  }
  if (problems.length > 0) {
    throw new Error(`Konfigurasi production tidak aman: ${problems.join("; ")}`);
  }
}

validateEnv();

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API jalan di http://localhost:${info.port}`);
});
