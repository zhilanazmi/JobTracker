import type { Context, MiddlewareHandler } from "hono";

/**
 * Middleware keamanan API (OWASP ASVS L2): header, CSRF, rate limit,
 * dan logger yang tidak membocorkan query string (code/state OAuth
 * tidak boleh masuk log).
 */

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Request dianggap HTTPS bila production (TLS di Nginx/Cloudflare) atau proxy bilang begitu. */
export function isHttpsRequest(c: Context): boolean {
  if (isProduction()) return true;
  if (c.req.header("x-forwarded-proto")?.split(",")[0]?.trim() === "https") return true;
  try {
    return new URL(c.req.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Header keamanan untuk semua respons API; data pribadi tidak boleh di-cache. */
export const securityHeaders: MiddlewareHandler = async (c, next) => {
  c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  c.header("Cross-Origin-Resource-Policy", "same-origin");
  c.header("Cache-Control", "no-store");
  if (isHttpsRequest(c)) {
    c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  await next();
};

const MUTATIONS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/**
 * CSRF: mutasi berbasis cookie wajib membawa Origin yang persis sama
 * dengan WEB_ORIGIN. Browser selalu mengirim Origin untuk mutasi
 * fetch; request tanpa Origin ditolak (fail closed), bukan diloloskan.
 */
export const csrfGuard: MiddlewareHandler = async (c, next) => {
  if (MUTATIONS.has(c.req.method)) {
    const webOrigin = process.env.WEB_ORIGIN;
    const origin = c.req.header("Origin");
    if (webOrigin) {
      if (origin !== webOrigin) {
        return c.json({ error: { code: "CSRF", message: "Origin tidak diizinkan" } }, 403);
      }
    } else if (isProduction()) {
      return c.json({ error: { code: "CSRF", message: "Origin tidak diizinkan" } }, 403);
    }
  }
  await next();
};

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^[0-9a-fA-F:]+$/;

function validIp(value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (IPV4.test(v) && v.split(".").every((n) => Number(n) <= 255)) return v;
  if (v.includes(":") && IPV6.test(v)) return v.toLowerCase();
  return null;
}

/**
 * IP klien untuk rate limit. Di belakang Cloudflare, CF-Connecting-IP
 * ditulis ulang oleh Cloudflare sehingga tidak bisa dipalsukan klien
 * selama origin hanya menerima trafik dari Cloudflare (lihat
 * docs/DEPLOY-VPS-NGINX.md). Fallback: entri pertama X-Forwarded-For.
 */
export function clientIp(c: Context): string {
  return (
    validIp(c.req.header("cf-connecting-ip")) ??
    validIp(c.req.header("x-forwarded-for")?.split(",")[0]) ??
    "unknown"
  );
}

interface Bucket {
  count: number;
  reset: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

/** Rate limit in-memory per endpoint + IP, dengan pembersihan bucket kedaluwarsa. */
export function rateLimit(max: number, windowMs: number): MiddlewareHandler {
  return async (c, next) => {
    const key = `${c.req.method} ${c.req.path}:${clientIp(c)}`;
    const now = Date.now();
    if (buckets.size > MAX_BUCKETS) {
      for (const [k, b] of buckets) {
        if (b.reset < now) buckets.delete(k);
      }
    }
    const b = buckets.get(key);
    if (!b || b.reset < now) {
      buckets.set(key, { count: 1, reset: now + windowMs });
    } else {
      b.count++;
      if (b.count > max) {
        c.header("Retry-After", String(Math.max(1, Math.ceil((b.reset - now) / 1000))));
        return c.json(
          { error: { code: "RATE_LIMIT", message: "Terlalu banyak percobaan. Coba lagi sebentar." } },
          429,
        );
      }
    }
    await next();
  };
}

/** Logger ringkas: method + path TANPA query string + status + durasi. */
export const safeLogger: MiddlewareHandler = async (c, next) => {
  const start = Date.now();
  await next();
  console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${Date.now() - start}ms`);
};
