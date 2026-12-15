import Link from "next/link";
import { io } from "next/cache";
import { requireRestaurant } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/money";
import { startOfLocalDay, weekMetrics, type OrderRow } from "@/lib/metrics";
import type { PricedLine } from "@/lib/order/types";
import { ui } from "@/components/ui";
import { AutoRefresh } from "./AutoRefresh";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

type Order = {
  id: string; number: number; type: "delivery" | "pickup" | "table"; table_number: number | null;
  customer_name: string; customer_phone: string | null; address: string | null; neighborhood: string | null;
  payment_method: "pix" | "card" | "cash"; change_for_cents: number | null; notes: string | null;
  items: PricedLine[]; total_cents: number; created_at: string;
};

const TYPE = { delivery: "🛵 Entrega", pickup: "🏃 Retirada", table: "🍽️ Mesa" };
const PAY = { pix: "Pix", card: "Cartão", cash: "Dinheiro" };

export default async function Page() {
  const r = await requireRestaurant();
  const supabase = await createClient();
  await io();
  const now = new Date();
  const today = startOfLocalDay(now, r.timezone);
  const weekStart = startOfLocalDay(now, r.timezone, 6);

  const [{ data: todayOrders }, { data: weekOrders }, { count: itemCount }] = await Promise.all([
    supabase.from("orders").select("id, number, type, table_number, customer_name, customer_phone, address, neighborhood, payment_method, change_for_cents, notes, items, total_cents, created_at")
      .eq("restaurant_id", r.id).gte("created_at", today.toISOString()).order("created_at", { ascending: false }).limit(200),
    supabase.from("orders").select("created_at, total_cents, items")
      .eq("restaurant_id", r.id).gte("created_at", weekStart.toISOString()).limit(5000),
    supabase.from("items").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id),
  ]);

  const orders = (todayOrders ?? []) as Order[];
  const m = weekMetrics((weekOrders ?? []) as OrderRow[], now, r.timezone);
  const todayRevenue = orders.reduce((s, o) => s + o.total_cents, 0);
  const maxDay = Math.max(1, ...m.days.map((d) => d.revenueCents));
  const time = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: r.timezone, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={60} />

      {r.status !== "active" && (
        <div className="rounded-2xl bg-amber-50 p-4 text-amber-900">
          Seu cardápio ainda não está publicado. <Link href="/painel/comecar" className="font-bold underline">Terminar configuração</Link>
        </div>
      )}
      {itemCount === 0 && (
        <div className="rounded-2xl bg-green-50 p-4 text-green-900">
          Próximo passo: <Link href="/painel/cardapio" className="font-bold underline">cadastre os itens do seu cardápio</Link>.
        </div>
      )}

      <section>
        <div className="flex items-end justify-between">
          <h1 className={ui.h1}>Pedidos de hoje</h1>
          <p className="text-sm text-stone-600">{orders.length} pedidos · {formatBRL(todayRevenue)}</p>
        </div>
        {orders.length === 0 && <p className={`${ui.card} mt-3 text-center text-stone-500`}>Nenhum pedido hoje ainda.</p>}
        <ul className="mt-3 space-y-2">
          {orders.map((o) => (
            <li key={o.id}>
              <details className={ui.card}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-bold">#{o.number}</span> <span className="text-stone-500">{time(o.created_at)}</span>
                    <span className="block truncate">{o.customer_name}</span>
                    <span className="text-xs text-stone-500">{o.type === "table" ? `🍽️ Mesa ${o.table_number}` : TYPE[o.type]} · {PAY[o.payment_method]}</span>
                  </span>
                  <span className="shrink-0 font-bold">{formatBRL(o.total_cents)}</span>
                </summary>
                <div className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-sm">
                  {o.items.map((l, i) => (
                    <p key={i}>
                      {l.quantity}x {l.name}
                      {l.options.length > 0 && <span className="text-stone-500"> ({l.options.map((x) => x.name).join(", ")})</span>}
                      {l.note && <span className="text-stone-500"> · {l.note}</span>}
                    </p>
                  ))}
                  {o.address && <p className="pt-2">📍 {o.address}{o.neighborhood ? ` - ${o.neighborhood}` : ""}</p>}
                  {o.customer_phone && <p>📞 {o.customer_phone}</p>}
                  {o.change_for_cents ? <p>💵 Troco para {formatBRL(o.change_for_cents)}</p> : null}
                  {o.notes && <p>📝 {o.notes}</p>}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Últimos 7 dias</h2>
        <div className="grid grid-cols-3 gap-2">
          <div className={ui.card}><p className="text-xs text-stone-500">Pedidos</p><p className="text-xl font-bold">{m.totalOrders}</p></div>
          <div className={ui.card}><p className="text-xs text-stone-500">Faturamento</p><p className="text-xl font-bold">{formatBRL(m.totalRevenueCents)}</p></div>
          <div className={ui.card}><p className="text-xs text-stone-500">Ticket médio</p><p className="text-xl font-bold">{formatBRL(m.averageTicketCents)}</p></div>
        </div>
        <div className={ui.card}>
          <p className="text-sm font-semibold">Faturamento por dia</p>
          <div className="mt-3 flex h-32 items-end gap-2">
            {m.days.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.orders} pedidos · ${formatBRL(d.revenueCents)}`}>
                <div className="w-full rounded-t-md bg-green-600" style={{ height: `${Math.max(2, (d.revenueCents / maxDay) * 100)}%` }} />
                <span className="text-xs text-stone-500">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={ui.card}>
          <p className="text-sm font-semibold">Mais vendidos</p>
          {m.topItems.length === 0 && <p className="mt-2 text-sm text-stone-500">Ainda sem vendas na semana.</p>}
          <ol className="mt-2 space-y-1">
            {m.topItems.map((i, idx) => (
              <li key={i.name} className="flex justify-between text-sm">
                <span>{idx + 1}. {i.name}</span>
                <span className="text-stone-600">{i.quantity} un · {formatBRL(i.revenueCents)}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
