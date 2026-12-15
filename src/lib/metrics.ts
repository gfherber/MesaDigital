import type { PricedLine } from "@/lib/order/types";

/** Data local (AAAA-MM-DD) de um instante, no fuso informado. */
export function localDate(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Diferença (ms) entre o horário local do fuso e UTC naquele instante. */
function tzOffsetMs(d: Date, timeZone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Instante (UTC) da meia-noite local, `daysAgo` dias atrás. */
export function startOfLocalDay(now: Date, timeZone: string, daysAgo = 0): Date {
  const [y, m, d] = localDate(now, timeZone).split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d - daysAgo));
  return new Date(guess.getTime() - tzOffsetMs(guess, timeZone));
}

export type OrderRow = { created_at: string; total_cents: number; items: PricedLine[] };

export function weekMetrics(orders: OrderRow[], now: Date, timeZone: string) {
  const days: { date: string; label: string; orders: number; revenueCents: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const start = startOfLocalDay(now, timeZone, i);
    const date = localDate(start, timeZone);
    const label = new Intl.DateTimeFormat("pt-BR", { timeZone, weekday: "short" }).format(start).replace(".", "");
    days.push({ date, label, orders: 0, revenueCents: 0 });
  }
  const byDate = new Map(days.map((d) => [d.date, d]));
  const items = new Map<string, { name: string; quantity: number; revenueCents: number }>();

  for (const o of orders) {
    const day = byDate.get(localDate(new Date(o.created_at), timeZone));
    if (!day) continue;
    day.orders += 1;
    day.revenueCents += o.total_cents;
    for (const l of o.items ?? []) {
      const cur = items.get(l.name) ?? { name: l.name, quantity: 0, revenueCents: 0 };
      cur.quantity += l.quantity;
      cur.revenueCents += l.lineTotalCents;
      items.set(l.name, cur);
    }
  }
  const totalOrders = days.reduce((s, d) => s + d.orders, 0);
  const totalRevenue = days.reduce((s, d) => s + d.revenueCents, 0);
  return {
    days,
    totalOrders,
    totalRevenueCents: totalRevenue,
    averageTicketCents: totalOrders ? Math.round(totalRevenue / totalOrders) : 0,
    topItems: [...items.values()].sort((a, b) => b.quantity - a.quantity || b.revenueCents - a.revenueCents).slice(0, 5),
  };
}
