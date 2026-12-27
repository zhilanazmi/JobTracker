import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import {
  buildGoogleAuthUrl,
  createPkcePair,
  decideAccountResolution,
  googleConfig,
  googleDisplayName,
  parseGoogleClaims,
  validateDestination,
} from "../src/google-auth";

/**
 * Unit test bagian murni login Google: validasi tujuan, PKCE, URL otorisasi,
 * klaim ID token, dan keputusan resolusi akun. Tanpa DB dan tanpa jaringan.
 */

describe("validateDestination", () => {
  it("path internal dipertahankan", () => {
    expect(validateDestination("/tracker")).toBe("/tracker");
    expect(validateDestination("/tracker?q=abc")).toBe("/tracker?q=abc");
  });

  it("URL luar, protocol-relative, dan halaman auth jatuh ke dashboard", () => {
    expect(validateDestination("https://jahat.example")).toBe("/dashboard");
    expect(validateDestination("//jahat.example")).toBe("/dashboard");
    expect(validateDestination("/login")).toBe("/dashboard");
    expect(validateDestination("/register?from=/tracker")).toBe("/dashboard");
    expect(validateDestination(null)).toBe("/dashboard");
    expect(validateDestination(undefined)).toBe("/dashboard");
    expect(validateDestination("")).toBe("/dashboard");
  });
});

describe("PKCE dan URL otorisasi", () => {
  it("challenge adalah SHA-256 base64url dari verifier", () => {
    const { verifier, challenge } = createPkcePair();
    expect(challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    expect(verifier.length).toBeGreaterThanOrEqual(43);
  });

  it("URL memuat scope, state, dan challenge S256", () => {
    const url = new URL(
      buildGoogleAuthUrl({
        clientId: "client-123",
        redirectUri: "http://localhost:5173/api/auth/google/callback",
        state: "state-abc",
        codeChallenge: "challenge-xyz",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("client_id")).toBe("client-123");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "http://localhost:5173/api/auth/google/callback",
    );
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("state")).toBe("state-abc");
    expect(url.searchParams.get("code_challenge")).toBe("challenge-xyz");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  });
});

describe("googleConfig", () => {
  const full = {
    GOOGLE_CLIENT_ID: "id",
    GOOGLE_CLIENT_SECRET: "secret",
    GOOGLE_REDIRECT_URI: "http://localhost:5173/api/auth/google/callback",
    JWT_SECRET: "jwt",
  };

  it("lengkap -> konfigurasi terisi", () => {
    expect(googleConfig(full as NodeJS.ProcessEnv)).toEqual({
      clientId: "id",
      clientSecret: "secret",
      redirectUri: "http://localhost:5173/api/auth/google/callback",
    });
  });

  it("ada yang kosong -> null, fitur mati rapi", () => {
    expect(googleConfig({} as NodeJS.ProcessEnv)).toBeNull();
    expect(googleConfig({ ...full, GOOGLE_CLIENT_SECRET: " " } as NodeJS.ProcessEnv)).toBeNull();
    expect(googleConfig({ ...full, JWT_SECRET: undefined } as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe("parseGoogleClaims", () => {
  const base = {
    iss: "https://accounts.google.com",
    aud: "client-123",
    sub: "google-sub-1",
    email: "zhillan@example.com",
    email_verified: true,
    name: "Zhillan Azmi",
  };

  it("klaim sah diterima, termasuk issuer tanpa https dan aud array", () => {
    expect(parseGoogleClaims(base, "client-123")).toEqual({
      sub: "google-sub-1",
      email: "zhillan@example.com",
      name: "Zhillan Azmi",
    });
    expect(
      parseGoogleClaims({ ...base, iss: "accounts.google.com", aud: ["client-123"] }, "client-123"),
    ).not.toBeNull();
  });

  it("issuer/audience salah, email belum terverifikasi, sub/email hilang -> null", () => {
    expect(parseGoogleClaims({ ...base, iss: "https://jahat.example" }, "client-123")).toBeNull();
    expect(parseGoogleClaims(base, "client-lain")).toBeNull();
    expect(parseGoogleClaims({ ...base, email_verified: false }, "client-123")).toBeNull();
    expect(parseGoogleClaims({ ...base, email_verified: "true" }, "client-123")).toBeNull();
    expect(parseGoogleClaims({ ...base, sub: undefined }, "client-123")).toBeNull();
    expect(parseGoogleClaims({ ...base, email: undefined }, "client-123")).toBeNull();
  });
});

describe("decideAccountResolution", () => {
  it("googleId dikenal -> existing", () => {
    expect(
      decideAccountResolution({ byGoogleId: { id: 1n }, byEmail: null, sub: "sub-1" }),
    ).toBe("existing");
  });

  it("email dikenal belum terhubung -> link", () => {
    expect(
      decideAccountResolution({
        byGoogleId: null,
        byEmail: { id: 2n, googleId: null },
        sub: "sub-1",
      }),
    ).toBe("link");
  });

  it("email sudah terhubung ke googleId berbeda -> conflict", () => {
    expect(
      decideAccountResolution({
        byGoogleId: null,
        byEmail: { id: 2n, googleId: "sub-lain" },
        sub: "sub-1",
      }),
    ).toBe("conflict");
  });

  it("tidak dikenal dua-duanya -> create", () => {
    expect(decideAccountResolution({ byGoogleId: null, byEmail: null, sub: "sub-1" })).toBe(
      "create",
    );
  });
});

describe("googleDisplayName", () => {
  it("pakai nama Google, fallback bagian lokal email, maks 100 karakter", () => {
    expect(googleDisplayName("Zhillan Azmi", "z@example.com")).toBe("Zhillan Azmi");
    expect(googleDisplayName(null, "zhillan.azmi@example.com")).toBe("zhillan.azmi");
    expect(googleDisplayName("  ", "z@example.com")).toBe("z");
    expect(googleDisplayName("a".repeat(150), "z@example.com")).toHaveLength(100);
  });
});
