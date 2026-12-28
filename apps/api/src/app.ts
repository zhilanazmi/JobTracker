import { Hono } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import { requireAuth, handleRegister, handleLogin, handleRefresh, handleLogout } from "./auth";
import { handleGoogleStart, handleGoogleCallback } from "./google-auth";
import { dashboardRoutes } from "./routes/dashboard";
import { applicationRoutes } from "./routes/applications";
import { registerResources } from "./routes/resources";
import { optionRoutes, extraRoutes } from "./routes/options";
import { exportRoutes } from "./routes/export";
import { profileRoutes } from "./routes/profile";
import { NotFoundError } from "./services/applications";
import { csrfGuard, rateLimit, safeLogger, securityHeaders } from "./security";
import { HTTPException } from "hono/http-exception";

export const app = new Hono();

app.use(safeLogger);
app.use(securityHeaders);
app.use(
  "*",
  cors({
    // Hanya origin web sendiri, tidak pernah memantulkan origin asing.
    origin: (origin) => (origin === process.env.WEB_ORIGIN ? origin : null),
    credentials: true,
  }),
);
app.use("*", csrfGuard);
// Payload terbesar yang sah (pertanyaan STAR dsb) jauh di bawah batas ini.
app.use(
  "/api/*",
  bodyLimit({
    maxSize: 128 * 1024,
    onError: (c) =>
      c.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Payload terlalu besar" } }, 413),
  }),
);

app.onError((err, c) => {
  if (err instanceof NotFoundError) {
    // 404, bukan 403 — tidak bocorkan keberadaan data.
    return c.json({ error: { code: "NOT_FOUND", message: "Resource tidak ditemukan" } }, 404);
  }
  if (err instanceof HTTPException) {
    return c.json(
      { error: { code: err.status === 401 ? "UNAUTHENTICATED" : "ERROR", message: err.message } },
      err.status,
    );
  }
  // JSON rusak / id bukan angka: kesalahan klien, bukan 500.
  if (err instanceof SyntaxError) {
    return c.json({ error: { code: "VALIDATION", message: "Data tidak valid" } }, 400);
  }
  // Error Prisma yang dikenal dipetakan tanpa membocorkan detail skema.
  const code = (err as { code?: unknown })?.code;
  if (code === "P2002") {
    return c.json({ error: { code: "DUPLICATE", message: "Data sudah ada" } }, 409);
  }
  if (code === "P2025") {
    return c.json({ error: { code: "NOT_FOUND", message: "Resource tidak ditemukan" } }, 404);
  }
  if (code === "P2003" || code === "P2011" || code === "P2020") {
    return c.json({ error: { code: "VALIDATION", message: "Data tidak valid" } }, 400);
  }
  console.error(err);
  return c.json({ error: { code: "INTERNAL", message: "Terjadi kesalahan" } }, 500);
});

app.notFound((c) =>
  c.json({ error: { code: "NOT_FOUND", message: "Resource tidak ditemukan" } }, 404),
);

// Auth (rate limit per endpoint + IP)
app.post("/api/auth/register", rateLimit(10, 60_000), handleRegister);
app.post("/api/auth/login", rateLimit(10, 60_000), handleLogin);
app.get("/api/auth/google", rateLimit(20, 60_000), handleGoogleStart);
app.get("/api/auth/google/callback", rateLimit(20, 60_000), handleGoogleCallback);
app.post("/api/auth/refresh", rateLimit(60, 60_000), handleRefresh);
app.post("/api/auth/logout", handleLogout);
app.get("/api/health", (c) => c.json({ ok: true }));

// Protected: semua /api/* lain wajib sesi valid.
app.use("/api/*", requireAuth);

app.route("/api/dashboard", dashboardRoutes);
app.route("/api/applications", applicationRoutes);
app.route("/api/options", optionRoutes);
app.route("/api/export", exportRoutes);
app.route("/api", extraRoutes); // sample-data, offers/from-application
app.route("/api/profile", profileRoutes);
registerResources(app);
