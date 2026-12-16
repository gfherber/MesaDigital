"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatBRL } from "@/lib/money";
import { mediaUrl } from "@/lib/env";
import type { PublicMenu } from "@/lib/menu";
import type { MenuItem } from "@/lib/order/types";
import { CartProvider, useCart } from "./cart";
import { CartSheet } from "./CartSheet";
import { ItemSheet } from "./ItemSheet";
import { OpenStatusBadge, useOpenStatus } from "./OpenStatusBadge";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** "a partir de" quando uma escolha obrigatória pode aumentar o preço. */
const startsFrom = (item: MenuItem) =>
  item.groups.some((g) => g.min_select > 0 && g.options.some((o) => o.price_delta_cents > 0));

function Price({ item, className = "" }: { item: MenuItem; className?: string }) {
  if (item.is_sold_out) return <span className={`text-stone-500 ${className}`}>Esgotado</span>;
  return (
    <span className={className}>
      {startsFrom(item) && <span className="text-xs font-normal text-stone-500">a partir de </span>}
      {formatBRL(item.price_cents)}
    </span>
  );
}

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
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const tabsRef = useRef<HTMLElement>(null);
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

  const featured = useMemo(() => items.filter((i) => i.is_featured && !i.is_sold_out), [items]);

  // Aba da categoria acompanha a rolagem.
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(`cat-${s.id}`)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveCat(visible[0].target.id.slice(4));
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!activeCat) return;
    const tab = tabsRef.current?.querySelector<HTMLElement>(`[data-cat="${activeCat}"]`);
    tab?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [activeCat]);

  const logo = mediaUrl(restaurant.logo_path);
  const cover = mediaUrl(restaurant.cover_path);
  const minFee = zones.length ? Math.min(...zones.map((z) => z.fee_cents)) : null;
  const { delivery_minutes_min: tMin, delivery_minutes_max: tMax } = restaurant;
  const deliveryTime = tMin != null && tMax != null ? `${tMin}-${tMax} min` : tMin != null ? `${tMin} min` : tMax != null ? `até ${tMax} min` : null;
  const showDelivery = restaurant.accepts_delivery && minFee !== null && !table;

  return (
    <div className="mx-auto w-full max-w-2xl bg-white pb-28">
      <header>
        <div className="relative h-36 w-full overflow-hidden bg-brand sm:h-44">
          {cover ? (
            <Image src={cover} alt="" fill priority sizes="(max-width: 672px) 100vw, 672px" className="object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-black/0 to-black/25" />
          )}
        </div>
        <div className="relative px-4 pb-4">
          <div className="-mt-10 flex items-end gap-3">
            {logo ? (
              <Image src={logo} alt={`Logo ${restaurant.name}`} width={80} height={80} priority
                className="h-20 w-20 shrink-0 rounded-full bg-white object-cover shadow-md ring-4 ring-white" />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-brand text-3xl font-bold text-brand-fg shadow-md ring-4 ring-white" aria-hidden>
                {restaurant.name.slice(0, 1)}
              </div>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold leading-tight">{restaurant.name}</h1>
          {restaurant.address && <p className="mt-0.5 line-clamp-1 text-sm text-stone-500">{restaurant.address}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <OpenStatusBadge status={status} />
            {table && <span className="rounded-full bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white">Mesa {table}</span>}
          </div>
          {(deliveryTime || showDelivery || (restaurant.min_order_cents > 0 && !table)) && (
            <dl className="mt-3 flex divide-x divide-stone-200 rounded-xl border border-stone-200 text-center text-sm">
              {deliveryTime && !table && (
                <div className="flex-1 px-2 py-2">
                  <dt className="text-xs text-stone-500">Entrega</dt>
                  <dd className="font-semibold">{deliveryTime}</dd>
                </div>
              )}
              {showDelivery && (
                <div className="flex-1 px-2 py-2">
                  <dt className="text-xs text-stone-500">{minFee === 0 ? "Taxa" : "Taxa a partir de"}</dt>
                  <dd className="font-semibold">{minFee === 0 ? "Grátis" : formatBRL(minFee!)}</dd>
                </div>
              )}
              {restaurant.min_order_cents > 0 && !table && (
                <div className="flex-1 px-2 py-2">
                  <dt className="text-xs text-stone-500">Pedido mínimo</dt>
                  <dd className="font-semibold">{formatBRL(restaurant.min_order_cents)}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </header>

      {status && !status.open && (
        <div className="mx-4 mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          Estamos fechados agora{status.next ? ` e abrimos ${status.next.label}` : ""}. Você pode olhar o cardápio, mas os pedidos estão pausados.
        </div>
      )}

      <div className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="px-4 pt-3">
          <div className="flex items-center gap-2 rounded-xl bg-stone-100 px-3">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-stone-500" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Buscar em ${restaurant.name}`}
              aria-label="Buscar no cardápio"
              className="w-full bg-transparent py-2.5 text-base outline-none"
            />
          </div>
        </div>
        <nav ref={tabsRef} className="no-scrollbar flex gap-5 overflow-x-auto px-4" aria-label="Categorias">
          {sections.map((s) => {
            const active = (activeCat ?? sections[0]?.id) === s.id;
            return (
              <a
                key={s.id}
                href={`#cat-${s.id}`}
                data-cat={s.id}
                aria-current={active ? "true" : undefined}
                onClick={() => setActiveCat(s.id)}
                className={`shrink-0 border-b-[3px] py-3 text-sm font-semibold transition-colors ${active ? "border-brand text-stone-900" : "border-transparent text-stone-500"}`}
              >
                {s.name}
              </a>
            );
          })}
        </nav>
      </div>

      {featured.length > 0 && !query && (
        <section className="pt-5" aria-label="Destaques">
          <h2 className="px-4 text-lg font-bold">Destaques</h2>
          <ul className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
            {featured.map((item) => {
              const photo = mediaUrl(item.photo_path);
              return (
                <li key={item.id} className="w-36 shrink-0">
                  <button onClick={() => setOpenItem(item)} className="w-full text-left">
                    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-stone-100">
                      {photo ? (
                        <Image src={photo} alt="" fill sizes="144px" className="object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-3xl" aria-hidden>🍽️</div>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{item.name}</p>
                    <Price item={item} className="mt-0.5 block text-sm font-semibold text-green-700" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <main>
        {sections.length === 0 && <p className="py-10 text-center text-stone-500">Nenhum item encontrado.</p>}
        {sections.map((s) => (
          <section key={s.id} id={`cat-${s.id}`} className="scroll-mt-28 pt-6">
            <h2 className="px-4 text-lg font-bold">{s.name}</h2>
            <ul className="mt-1 divide-y divide-stone-100">
              {s.items.map((item) => {
                const photo = mediaUrl(item.photo_path);
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => setOpenItem(item)}
                      className={`flex w-full gap-4 px-4 py-4 text-left active:bg-stone-50 ${item.is_sold_out ? "opacity-60" : ""}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug">{item.name}</p>
                        {item.description && <p className="mt-1 line-clamp-2 text-sm leading-snug text-stone-500">{item.description}</p>}
                        <Price item={item} className="mt-2 block font-semibold text-green-700" />
                      </div>
                      {photo && (
                        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                          <Image src={photo} alt="" fill sizes="96px" className="object-cover" />
                        </div>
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
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-xl bg-brand px-4 py-3.5 font-bold text-brand-fg"
          >
            <span className="flex items-center gap-2">
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" />
              </svg>
              <span className="rounded-md bg-black/15 px-1.5 text-sm">{cart.count}</span>
            </span>
            <span>Ver sacola</span>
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
