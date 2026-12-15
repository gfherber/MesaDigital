"use client";

import Image from "next/image";
import { useState } from "react";
import { formatBRL } from "@/lib/money";
import { mediaUrl } from "@/lib/env";
import type { MenuItem } from "@/lib/order/types";
import { Sheet } from "./Sheet";
import { useCart } from "./cart";

export function ItemSheet({ item, onClose, canOrder }: { item: MenuItem; onClose: () => void; canOrder: boolean }) {
  const { add } = useCart();
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const photo = mediaUrl(item.photo_path);

  const toggle = (groupId: string, optionId: string, max: number) =>
    setSelected((prev) => {
      const cur = prev[groupId] ?? [];
      if (cur.includes(optionId)) return { ...prev, [groupId]: cur.filter((id) => id !== optionId) };
      if (max === 1) return { ...prev, [groupId]: [optionId] };
      if (cur.length >= max) return prev;
      return { ...prev, [groupId]: [...cur, optionId] };
    });

  const optionIds = Object.values(selected).flat();
  const missing = item.groups.find((g) => (selected[g.id]?.length ?? 0) < g.min_select);
  const extras = item.groups
    .flatMap((g) => g.options)
    .filter((o) => optionIds.includes(o.id))
    .reduce((s, o) => s + o.price_delta_cents, 0);
  const total = (item.price_cents + extras) * quantity;

  const footer = item.is_sold_out ? (
    <p className="py-2 text-center font-semibold text-stone-500">Esgotado no momento</p>
  ) : (
    <div className="flex items-center gap-3">
      <div className="flex items-center rounded-xl border border-stone-200">
        <button className="px-4 py-3 text-xl" aria-label="Diminuir" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
        <span className="w-6 text-center font-semibold" aria-live="polite">{quantity}</span>
        <button className="px-4 py-3 text-xl" aria-label="Aumentar" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>+</button>
      </div>
      <button
        disabled={!!missing || !canOrder}
        onClick={() => {
          add({ itemId: item.id, quantity, optionIds, note: note.trim() || undefined });
          onClose();
        }}
        className="flex flex-1 items-center justify-between rounded-xl bg-brand px-4 py-3 font-semibold text-brand-fg disabled:opacity-50"
      >
        <span>{!canOrder ? "Fechado agora" : missing ? `Escolha: ${missing.name}` : "Adicionar"}</span>
        <span>{formatBRL(total)}</span>
      </button>
    </div>
  );

  return (
    <Sheet open onClose={onClose} title={item.name} footer={footer}>
      {photo && (
        <div className="relative aspect-[4/3] w-full bg-stone-100">
          <Image src={photo} alt={item.name} fill sizes="(max-width: 640px) 100vw, 512px" className="object-cover" />
        </div>
      )}
      <div className="space-y-5 p-4">
        <div>
          {item.description && <p className="text-stone-600">{item.description}</p>}
          <p className="mt-2 text-lg font-bold">{formatBRL(item.price_cents)}</p>
        </div>

        {item.groups.map((g) => {
          const count = selected[g.id]?.length ?? 0;
          const required = g.min_select > 0;
          const hint = g.max_select === 1 ? "Escolha 1" : g.min_select > 0 ? `Escolha de ${g.min_select} a ${g.max_select}` : `Até ${g.max_select}`;
          return (
            <fieldset key={g.id}>
              <legend className="flex w-full items-center justify-between rounded-lg bg-stone-100 px-3 py-2">
                <span>
                  <span className="block font-semibold">{g.name}</span>
                  <span className="text-xs text-stone-500">{hint}</span>
                </span>
                {required && (
                  <span className={`rounded px-2 py-0.5 text-xs font-bold ${count >= g.min_select ? "bg-green-100 text-green-800" : "bg-stone-800 text-white"}`}>
                    {count >= g.min_select ? "OK" : "Obrigatório"}
                  </span>
                )}
              </legend>
              <ul className="divide-y divide-stone-100">
                {g.options.map((o) => {
                  const checked = selected[g.id]?.includes(o.id) ?? false;
                  const full = !checked && g.max_select > 1 && count >= g.max_select;
                  return (
                    <li key={o.id}>
                      <label className={`flex items-center justify-between gap-3 px-1 py-3 ${o.is_sold_out || full ? "opacity-50" : ""}`}>
                        <span>
                          {o.name}
                          {o.is_sold_out && <span className="ml-2 text-xs text-stone-500">esgotado</span>}
                        </span>
                        <span className="flex items-center gap-3">
                          {o.price_delta_cents > 0 && <span className="text-sm text-stone-600">+{formatBRL(o.price_delta_cents)}</span>}
                          <input
                            type={g.max_select === 1 ? "radio" : "checkbox"}
                            name={g.id}
                            checked={checked}
                            disabled={o.is_sold_out || full}
                            onChange={() => toggle(g.id, o.id, g.max_select)}
                            onClick={() => g.max_select === 1 && checked && !required && toggle(g.id, o.id, 1)}
                            className="h-5 w-5 accent-[var(--brand)]"
                          />
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          );
        })}

        <label className="block">
          <span className="text-sm font-semibold">Alguma observação?</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            rows={2}
            placeholder="Ex.: sem cebola, ponto da carne..."
            className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-base"
          />
        </label>
      </div>
    </Sheet>
  );
}
