"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatBRL } from "@/lib/money";
import { mediaUrl } from "@/lib/env";
import type { PublicMenu } from "@/lib/menu";
import type { MenuItem } from "@/lib/order/types";
import { CartProvider, useCart } from "./cart";
import { CartSheet } from "./CartSheet";
import { ItemSheet } from "./ItemSheet";
import { OpenStatusBadge, useOpenStatus } from "./OpenStatusBadge";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function MenuView({ menu }: { menu: PublicMenu }) {
  return (
    <CartProvider slug={menu.restaurant.slug} items={menu.items}>
      <MenuInner menu={menu} />
    </CartProvider>
  );
}

function MenuInner({ menu }: { menu: PublicMenu }) {
  const { restaurant, categories, items, hours, zones } = menu;
  const params = useSearchParams();
  const mesa = Number(params.get("mesa"));
  const table = restaurant.accepts_table && Number.isInteger(mesa) && mesa >= 1 && mesa <= 999 ? mesa : null;

  const status = useOpenStatus(hours, restaurant.timezone);
  const canOrder = status?.open === true && !!restaurant.whatsapp;

  const [query, setQuery] = useState("");
  const [openItem, setOpenItem] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const cart = useCart();

  const sections = useMemo(() => {
    const q = normalize(query.trim());
    return categories
      .map((c) => ({
        ...c,
        items: items.filter(
          (i) => i.category_id === c.id && (!q || normalize(`${i.name} ${i.description ?? ""}`).includes(q)),
        ),
      }))
      .filter((s) => s.items.length > 0);
  }, [categories, items, query]);

  const logo = mediaUrl(restaurant.logo_path);

  return (
    <div className="mx-auto w-full max-w-2xl pb-28">
      <header className="bg-brand px-4 pb-5 pt-6 text-brand-fg">
        <div className="flex items-center gap-4">
          {logo ? (
            <Image src={logo} alt={`Logo ${restaurant.name}`} width={64} height={64} priority className="h-16 w-16 rounded-2xl bg-white object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-2xl font-bold" aria-hidden>
              {restaurant.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{restaurant.name}</h1>
            {restaurant.address && <p className="truncate text-sm opacity-90">{restaurant.address}</p>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <OpenStatusBadge status={status} />
          {table && <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-stone-900">Mesa {table}</span>}
          {restaurant.min_order_cents > 0 && !table && (
            <span className="text-xs opacity-90">Pedido mínimo {formatBRL(restaurant.min_order_cents)}</span>
          )}
        </div>
      </header>

      {status && !status.open && (
        <div className="bg-red-50 px-4 py-3 text-sm text-red-800">
          Estamos fechados agora{status.next ? ` e abrimos ${status.next.label}` : ""}. Você pode olhar o cardápio, mas os pedidos estão pausados.
        </div>
      )}

      <div className="sticky top-0 z-20 border-b border-stone-200 bg-[#f6f6f4]/95 backdrop-blur">
        <div className="px-4 pt-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no cardápio"
            aria-label="Buscar no cardápio"
            className="w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-base"
          />
        </div>
        <nav className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3" aria-label="Categorias">
          {sections.map((s) => (
            <a key={s.id} href={`#cat-${s.id}`} className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-sm ring-1 ring-stone-200">
              {s.name}
            </a>
          ))}
        </nav>
      </div>

      <main className="px-4">
        {sections.length === 0 && <p className="py-10 text-center text-stone-500">Nenhum item encontrado.</p>}
        {sections.map((s) => (
          <section key={s.id} id={`cat-${s.id}`} className="scroll-mt-32 pt-6">
            <h2 className="mb-2 text-lg font-bold">{s.name}</h2>
            <ul className="space-y-2">
              {s.items.map((item) => {
                const photo = mediaUrl(item.photo_path);
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => setOpenItem(item)}
                      className={`flex w-full gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-stone-100 ${item.is_sold_out ? "opacity-60" : ""}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{item.name}</p>
                        {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-stone-500">{item.description}</p>}
                        <p className="mt-1.5 font-semibold">
                          {item.is_sold_out ? (
                            <span className="text-stone-500">Esgotado</span>
                          ) : (
                            <>
                              {item.groups.some((g) => g.min_select > 0 && g.options.some((o) => o.price_delta_cents > 0)) && (
                                <span className="text-xs font-normal text-stone-500">a partir de </span>
                              )}
                              {formatBRL(item.price_cents)}
                            </>
                          )}
                        </p>
                      </div>
                      {photo && (
                        <Image src={photo} alt="" width={88} height={88} className="h-22 w-22 shrink-0 rounded-xl bg-stone-100 object-cover" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-2xl bg-brand px-5 py-4 font-bold text-brand-fg shadow-lg"
          >
            <span className="rounded-lg bg-black/15 px-2 py-0.5 text-sm">{cart.count}</span>
            <span>Ver carrinho</span>
            <span>{formatBRL(cart.subtotalCents)}</span>
          </button>
        </div>
      )}

      {openItem && <ItemSheet item={openItem} onClose={() => setOpenItem(null)} canOrder={canOrder} />}
      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        restaurant={restaurant}
        zones={zones}
        table={table}
        canOrder={canOrder}
      />
    </div>
  );
}
