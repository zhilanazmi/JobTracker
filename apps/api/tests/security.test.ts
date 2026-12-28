import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { clientIp } from "../src/security";
import { escapeCsvCell } from "../src/routes/export";
import { validateDestination } from "../src/google-auth";

/**
 * Test hardening API tanpa DB: header keamanan, CSRF Origin, batas
 * payload, JSON rusak, rate limit, dan helper murni.
 */

const ORIGIN = "http://localhost:5173";
process.env.WEB_ORIGIN = ORIGIN;

describe("header keamanan API", () => {
  it("respons membawa CSP, nosniff, anti-frame, referrer, dan no-store", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("path API tak dikenal tanpa sesi ditolak 401 (deny by default)", async () => {
    const res = await app.request("/api/tidak-ada");
    expect(res.status).toBe(401);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("path publik tak dikenal 404 JSON berheader keamanan", async () => {
    const res = await app.request("/tidak-ada");
    expect(res.status).toBe(404);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("CSRF Origin", () => {
  it("mutasi tanpa Origin ditolak 403", async () => {
    const res = await app.request("/api/auth/logout", { method: "POST" });
    expect(res.status).toBe(403);
  });

  it("mutasi dengan Origin asing ditolak 403", async () => {
    const res = await app.request("/api/auth/logout", {
      method: "POST",
      headers: { Origin: "https://jahat.example" },
    });
    expect(res.status).toBe(403);
  });

  it("mutasi dengan Origin web sendiri lolos", async () => {
    const res = await app.request("/api/auth/logout", {
      method: "POST",
      headers: { Origin: ORIGIN },
    });
    expect(res.status).toBe(200);
  });
});

describe("validasi body", () => {
  it("JSON rusak menghasilkan 400, bukan 500", async () => {
    const res = await app.request("/api/auth/register", {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: "{bukan json",
    });
    expect(res.status).toBe(400);
  });

  it("payload di atas 128 KB ditolak 413", async () => {
    const res = await app.request("/api/auth/register", {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.id", password: "x".repeat(200_000), nama: "A" }),
    });
    expect(res.status).toBe(413);
  });
});

describe("rate limit", () => {
  it("endpoint Google start dibatasi per IP dengan Retry-After", async () => {
    const headers = { "cf-connecting-ip": "203.0.113.99" };
    let last: Response | undefined;
    for (let i = 0; i < 21; i++) {
      last = await app.request("/api/auth/google", { headers });
    }
    expect(last?.status).toBe(429);
    expect(last?.headers.get("retry-after")).toBeTruthy();
  });
});

describe("clientIp", () => {
  const ctx = (headers: Record<string, string>) =>
    ({ req: { header: (n: string) => headers[n.toLowerCase()] } }) as any;

  it("mengutamakan CF-Connecting-IP yang valid", () => {
    expect(
      clientIp(ctx({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" })),
    ).toBe("203.0.113.7");
  });

  it("mengabaikan nilai header yang bukan IP", () => {
    expect(clientIp(ctx({ "cf-connecting-ip": "bukan-ip", "x-forwarded-for": "198.51.100.2, 10.0.0.1" }))).toBe(
      "198.51.100.2",
    );
    expect(clientIp(ctx({ "x-forwarded-for": "999.999.999.999" }))).toBe("unknown");
  });
});

describe("escapeCsvCell", () => {
  it("menetralkan formula injection", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+cmd")).toBe("'+cmd");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
    expect(escapeCsvCell("PT Biasa")).toBe("PT Biasa");
    expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""');
  });
});

describe("validateDestination", () => {
  it("menolak backslash dan spasi yang bisa jadi open redirect", () => {
    expect(validateDestination("/\\jahat.example")).toBe("/dashboard");
    expect(validateDestination("/ tracker")).toBe("/dashboard");
    expect(validateDestination("/tracker?q=a")).toBe("/tracker?q=a");
    expect(validateDestination("/loginx")).toBe("/loginx");
  });
});
