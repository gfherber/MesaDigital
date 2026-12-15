import { describe, expect, it } from "vitest";
import { startOfLocalDay, weekMetrics } from "@/lib/metrics";

const TZ = "America/Sao_Paulo";
const now = new Date("2026-12-16T02:30:00Z"); // 15/12 23:30 em SP

describe("startOfLocalDay", () => {
  it("meia-noite de São Paulo em UTC", () => {
    expect(startOfLocalDay(now, TZ).toISOString()).toBe("2026-12-15T03:00:00.000Z");
    expect(startOfLocalDay(now, TZ, 6).toISOString()).toBe("2026-12-09T03:00:00.000Z");
  });
});

describe("weekMetrics", () => {
  const line = (name: string, quantity: number, total: number) => ({
    itemId: name, name, quantity, unitPriceCents: total / quantity, options: [], lineTotalCents: total,
  });
  it("agrupa por dia local, soma faturamento e ranqueia itens", () => {
    const m = weekMetrics([
      { created_at: "2026-12-16T01:00:00Z", total_cents: 5000, items: [line("X-Salada", 2, 4400)] }, // 15/12 22h SP
      { created_at: "2026-12-15T02:00:00Z", total_cents: 3000, items: [line("X-Salada", 1, 2200), line("Coca", 2, 1200)] }, // 14/12
      { created_at: "2026-12-01T12:00:00Z", total_cents: 9999, items: [line("Velho", 9, 9999)] }, // fora da semana
    ], now, TZ);
    expect(m.totalOrders).toBe(2);
    expect(m.totalRevenueCents).toBe(8000);
    expect(m.averageTicketCents).toBe(4000);
    expect(m.days.at(-1)).toMatchObject({ date: "2026-12-15", orders: 1, revenueCents: 5000 });
    expect(m.days.at(-2)).toMatchObject({ date: "2026-12-14", orders: 1 });
    expect(m.topItems[0]).toEqual({ name: "X-Salada", quantity: 3, revenueCents: 6600 });
    expect(m.topItems.map((i) => i.name)).not.toContain("Velho");
  });
});
