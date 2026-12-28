import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Context } from "hono";
import { root } from "./db";
import { isSecureCookie, issueTokens } from "./auth";
import { seedUserData } from "../prisma/seed.js";

/**
 * Login dengan Google: authorization code flow server-side + PKCE.
 * Google hanya membuktikan identitas; sesi tetap cookie JWT JobTracker
 * yang sama seperti login password (issueTokens).
 *
 * State anti-CSRF + PKCE verifier + tujuan akhir disimpan di cookie
 * httpOnly bertanda tangan HMAC (kunci JWT_SECRET), umur 10 menit,
 * dan selalu dihapus di callback apa pun hasilnya.
 */

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const STATE_COOKIE = "google_oauth_state";
const STATE_TTL_SEC = 10 * 60;

export const GOOGLE_ERRORS = {
  cancelled: "google_cancelled",
  notConfigured: "google_not_configured",
  failed: "google_failed",
} as const;

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Konfigurasi Google dari env; null bila belum lengkap (fitur mati rapi). */
export function googleConfig(env: NodeJS.ProcessEnv = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = env.GOOGLE_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri || !env.JWT_SECRET) return null;
  return { clientId, clientSecret, redirectUri };
}

/**
 * Tujuan setelah login: hanya path internal, bukan URL luar atau halaman
 * auth itu sendiri. Aturan sama dengan destination() di AuthPage.
 */
export function validateDestination(from: string | null | undefined): string {
  // Hanya path internal: tolak protocol-relative (//), backslash
  // (/\host dibaca sebagian browser sebagai //host), spasi/kontrol,
  // dan halaman auth itu sendiri.
  if (
    from &&
    /^\/[^\s\\]*$/.test(from) &&
    !from.startsWith("//") &&
    !/^\/(login|register)([/?#]|$)/.test(from)
  ) {
    return from;
  }
  return "/dashboard";
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function buildGoogleAuthUrl(args: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const params = new URLSearchParams({
    client_id: args.clientId,
    redirect_uri: args.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: args.state,
    code_challenge: args.codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

interface StatePayload {
  state: string;
  verifier: string;
  destination: string;
  exp: number;
}

function signState(payload: StatePayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/** Verifikasi tanda tangan + kedaluwarsa cookie state; null bila tidak sah. */
export function parseStateCookie(
  value: string | undefined,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): StatePayload | null {
  if (!value) return null;
  const [body, sig, ...rest] = value.split(".");
  if (!body || !sig || rest.length > 0) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as StatePayload;
    if (
      typeof payload.state !== "string" ||
      typeof payload.verifier !== "string" ||
      typeof payload.destination !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= nowSec
    ) {
      return null;
    }
    return { ...payload, destination: validateDestination(payload.destination) };
  } catch {
    return null;
  }
}

function statesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export interface GoogleClaims {
  sub: string;
  email: string;
  name: string | null;
}

/**
 * Validasi klaim ID token di luar tanda tangan (yang dicek jwtVerify):
 * issuer Google, audience client kita, sub + email ada, email terverifikasi.
 */
export function parseGoogleClaims(payload: JWTPayload, clientId: string): GoogleClaims | null {
  if (!payload.iss || !GOOGLE_ISSUERS.includes(payload.iss)) return null;
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(clientId)) return null;
  if (typeof payload.sub !== "string" || !payload.sub) return null;
  if (typeof payload.email !== "string" || !payload.email) return null;
  if (payload.email_verified !== true) return null;
  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : null,
  };
}

export type AccountResolution = "existing" | "link" | "conflict" | "create";

/**
 * Keputusan resolusi akun: googleId dikenal -> masuk; email dikenal dan
 * belum terhubung Google lain -> sambungkan; email sudah terhubung ke
 * googleId berbeda -> tolak; selain itu buat akun baru.
 */
export function decideAccountResolution(args: {
  byGoogleId: { id: bigint } | null;
  byEmail: { id: bigint; googleId: string | null } | null;
  sub: string;
}): AccountResolution {
  if (args.byGoogleId) return "existing";
  if (!args.byEmail) return "create";
  if (args.byEmail.googleId && args.byEmail.googleId !== args.sub) return "conflict";
  return "link";
}

/** Nama profil user Google baru: nama dari Google, fallback bagian lokal email. */
export function googleDisplayName(name: string | null, email: string): string {
  const fallback = email.split("@")[0]?.trim() || "Pengguna";
  return (name?.trim() || fallback).slice(0, 100);
}

function loginErrorRedirect(c: Context, code: string, destination?: string): Response {
  const params = new URLSearchParams({ error: code });
  if (destination && destination !== "/dashboard") params.set("from", destination);
  return c.redirect(`/login?${params.toString()}`);
}

function clearStateCookie(c: Context): void {
  deleteCookie(c, STATE_COOKIE, {
    path: "/api/auth/google",
    secure: isSecureCookie(c),
    httpOnly: true,
    sameSite: "Lax",
  });
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function googleJwks() {
  jwks ??= createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));
  return jwks;
}

export async function handleGoogleStart(c: Context): Promise<Response> {
  const destination = validateDestination(c.req.query("from"));
  const config = googleConfig();
  if (!config) {
    return loginErrorRedirect(c, GOOGLE_ERRORS.notConfigured, destination);
  }
  const state = randomBytes(32).toString("base64url");
  const { verifier, challenge } = createPkcePair();
  const payload: StatePayload = {
    state,
    verifier,
    destination,
    exp: Math.floor(Date.now() / 1000) + STATE_TTL_SEC,
  };
  setCookie(c, STATE_COOKIE, signState(payload, process.env.JWT_SECRET as string), {
    httpOnly: true,
    secure: isSecureCookie(c),
    sameSite: "Lax",
    path: "/api/auth/google",
    maxAge: STATE_TTL_SEC,
  });
  return c.redirect(
    buildGoogleAuthUrl({
      clientId: config.clientId,
      redirectUri: config.redirectUri,
      state,
      codeChallenge: challenge,
    }),
  );
}

export async function handleGoogleCallback(c: Context): Promise<Response> {
  const cookieValue = getCookie(c, STATE_COOKIE);
  clearStateCookie(c);

  const secret = process.env.JWT_SECRET;
  const statePayload = secret ? parseStateCookie(cookieValue, secret) : null;
  const destination = statePayload?.destination ?? "/dashboard";

  const oauthError = c.req.query("error");
  if (oauthError) {
    return loginErrorRedirect(
      c,
      oauthError === "access_denied" ? GOOGLE_ERRORS.cancelled : GOOGLE_ERRORS.failed,
      destination,
    );
  }

  const code = c.req.query("code");
  const state = c.req.query("state");
  if (!statePayload || !code || !state || !statesMatch(state, statePayload.state)) {
    return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
  }

  const config = googleConfig();
  if (!config) {
    return loginErrorRedirect(c, GOOGLE_ERRORS.notConfigured, destination);
  }

  try {
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: statePayload.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenRes.ok) {
      console.error(`Login Google: tukar code gagal (HTTP ${tokenRes.status})`);
      return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
    }
    const tokenBody = (await tokenRes.json()) as { id_token?: unknown };
    if (typeof tokenBody.id_token !== "string" || !tokenBody.id_token) {
      return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
    }

    const { payload } = await jwtVerify(tokenBody.id_token, googleJwks(), {
      algorithms: ["RS256"],
      issuer: GOOGLE_ISSUERS,
      audience: config.clientId,
    });
    const claims = parseGoogleClaims(payload, config.clientId);
    if (!claims) {
      return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
    }

    const byGoogleId = await root.user.findUnique({
      where: { googleId: claims.sub },
      select: { id: true },
    });
    const byEmail = byGoogleId
      ? null
      : await root.user.findUnique({
          where: { email: claims.email },
          select: { id: true, googleId: true },
        });
    const resolution = decideAccountResolution({ byGoogleId, byEmail, sub: claims.sub });

    let userId: bigint;
    if (resolution === "existing" && byGoogleId) {
      userId = byGoogleId.id;
    } else if (resolution === "link" && byEmail) {
      // Email terverifikasi Google sama dengan akun password: sambungkan.
      await root.user.update({ where: { id: byEmail.id }, data: { googleId: claims.sub } });
      userId = byEmail.id;
    } else if (resolution === "create") {
      const user = await root.user.create({
        data: {
          email: claims.email,
          passwordHash: null,
          googleId: claims.sub,
          profile: { create: { nama: googleDisplayName(claims.name, claims.email) } },
        },
      });
      // Sama seperti register: konfigurasi + 1 data contoh per kategori.
      await seedUserData(user.id);
      userId = user.id;
    } else {
      return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
    }

    await issueTokens(c, userId);
    return c.redirect(destination);
  } catch (err) {
    // Jangan log token/code/secret; cukup pesan errornya.
    console.error("Login Google gagal:", err instanceof Error ? err.message : "error tidak dikenal");
    return loginErrorRedirect(c, GOOGLE_ERRORS.failed, destination);
  }
}
