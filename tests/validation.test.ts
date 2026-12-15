import { describe, expect, it } from "vitest";
import { slugify, slugError } from "@/lib/slug";
import { hoursSchema, itemSchema, restaurantUpdateSchema } from "@/lib/validation";

describe("slug", () => {
  it("gera slug sem acento", () => {
    expect(slugify("Lanche do Zé!")).toBe("lanche-do-ze");
    expect(slugify("  Açaí & Cia  ")).toBe("acai-e-cia");
  });
  it("bloqueia slugs reservados e inválidos", () => {
    expect(slugError("painel")).toMatch(/reservado/);
    expect(slugError("ab")).toMatch(/3 letras/);
    expect(slugError("-abc")).toMatch(/minúsculas/);
    expect(slugError("lanche-do-ze")).toBeNull();
  });
});

describe("validação do painel", () => {
  it("normaliza WhatsApp e preço mínimo", () => {
    const r = restaurantUpdateSchema.parse({ whatsapp: "(11) 98888-7777", min_order_cents: "15,00" });
    expect(r).toEqual({ whatsapp: "5511988887777", min_order_cents: 1500 });
  });
  it("recusa WhatsApp inválido", () => {
    expect(restaurantUpdateSchema.safeParse({ whatsapp: "123" }).success).toBe(false);
  });
  it("valida item com grupos", () => {
    const base = {
      category_id: "00000000-0000-4000-8000-000000000001", name: "Pizza", description: "",
      price: "45", photo_path: null, is_active: true,
    };
    const ok = itemSchema.parse({ ...base, groups: [{ name: "Tamanho", min_select: 1, max_select: 1,
      options: [{ name: "Média", price: 0 }, { name: "Grande", price: "12,00" }] }] });
    expect(ok.price).toBe(4500);
    expect(ok.groups[0].options[1].price).toBe(1200);
    expect(ok.description).toBeNull();
    expect(itemSchema.safeParse({ ...base, groups: [{ name: "X", min_select: 2, max_select: 1, options: [{ name: "a", price: 0 }] }] }).success).toBe(false);
    expect(itemSchema.safeParse({ ...base, price: "abc", groups: [] }).success).toBe(false);
  });
  it("valida horários", () => {
    expect(hoursSchema.safeParse([{ weekday: 1, opens_at: "18:00", closes_at: "02:00" }]).success).toBe(true);
    expect(hoursSchema.safeParse([{ weekday: 1, opens_at: "18:00", closes_at: "18:00" }]).success).toBe(false);
    expect(hoursSchema.safeParse([{ weekday: 7, opens_at: "18:00", closes_at: "20:00" }]).success).toBe(false);
  });
});
