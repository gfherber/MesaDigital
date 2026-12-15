"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { priceLine } from "@/lib/order/total";
import type { CartLineInput, MenuItem, PricedLine } from "@/lib/order/types";

export type CartLine = CartLineInput & { key: string };

type CartState = {
  lines: CartLine[];
  priced: (PricedLine & { key: string })[];
  subtotalCents: number;
  count: number;
  add: (line: CartLineInput) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartState | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart fora do CartProvider");
  return ctx;
}

const lineKey = (l: CartLineInput) => `${l.itemId}|${[...l.optionIds].sort().join(",")}|${l.note ?? ""}`;

export function CartProvider({ slug, items, children }: { slug: string; items: MenuItem[]; children: ReactNode }) {
  const storageKey = `carrinho:${slug}`;
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega o carrinho salvo uma única vez
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (loaded) localStorage.setItem(storageKey, JSON.stringify(lines));
  }, [lines, loaded, storageKey]);

  const value = useMemo<CartState>(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    // Linhas que ficaram inválidas (item saiu do cardápio, esgotou) somem do carrinho.
    const priced: CartState["priced"] = [];
    for (const l of lines) {
      try {
        priced.push({ ...priceLine(byId.get(l.itemId), l), key: l.key });
      } catch {}
    }
    return {
      lines,
      priced,
      subtotalCents: priced.reduce((s, l) => s + l.lineTotalCents, 0),
      count: priced.reduce((s, l) => s + l.quantity, 0),
      add: (line) =>
        setLines((prev) => {
          const key = lineKey(line);
          const found = prev.find((l) => l.key === key);
          if (found) return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l));
          return [...prev, { ...line, key }];
        }),
      setQuantity: (key, quantity) =>
        setLines((prev) =>
          quantity <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, quantity) } : l)),
        ),
      remove: (key) => setLines((prev) => prev.filter((l) => l.key !== key)),
      clear: () => setLines([]),
    };
  }, [lines, items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
