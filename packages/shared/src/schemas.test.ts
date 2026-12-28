import { describe, expect, it } from "vitest";
import {
  applicationCreateSchema,
  dateSchema,
  loginSchema,
  moneySchema,
  portalSchema,
  reorderSchema,
} from "./schemas";

describe("validasi keamanan skema", () => {
  it("menolak URL javascript:/data: dan URL terlalu panjang", () => {
    const base = { namaPortal: "X" };
    expect(portalSchema.safeParse({ ...base, link: "javascript:alert(1)" }).success).toBe(false);
    expect(portalSchema.safeParse({ ...base, link: "data:text/html,halo" }).success).toBe(false);
    expect(
      portalSchema.safeParse({ ...base, link: `https://contoh.id/${"a".repeat(600)}` }).success,
    ).toBe(false);
    expect(portalSchema.safeParse({ ...base, link: "https://contoh.id/lowongan" }).success).toBe(true);
  });

  it("menolak tanggal yang tidak ada di kalender", () => {
    expect(dateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(dateSchema.safeParse("2026-13-01").success).toBe(false);
    expect(dateSchema.safeParse("2026-02-28").success).toBe(true);
  });

  it("membatasi digit uang agar muat Decimal(15,2)", () => {
    expect(moneySchema.safeParse("9999999999999.99").success).toBe(true);
    expect(moneySchema.safeParse("99999999999999.99").success).toBe(false);
  });

  it("menormalisasi email login", () => {
    const parsed = loginSchema.parse({ email: "  User@Contoh.ID ", password: "rahasia123" });
    expect(parsed.email).toBe("user@contoh.id");
  });

  it("membatasi jumlah ids reorder", () => {
    expect(reorderSchema.safeParse({ tipe: "prioritas", ids: Array(101).fill(1) }).success).toBe(false);
    expect(reorderSchema.safeParse({ tipe: "prioritas", ids: [1, 2] }).success).toBe(true);
  });

  it("mass assignment: field asing dibuang dari hasil parse", () => {
    const parsed = applicationCreateSchema.parse({
      perusahaan: "PT X",
      posisi: "Dev",
      status: "Applied",
      userId: 999,
      id: 999,
      isSample: true,
    } as any);
    expect(parsed).not.toHaveProperty("userId");
    expect(parsed).not.toHaveProperty("id");
    expect(parsed).not.toHaveProperty("isSample");
  });
});
