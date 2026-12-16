"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { formatBRL } from "@/lib/money";
import { mediaUrl } from "@/lib/env";
import { ui } from "@/components/ui";
import { createCategory, deleteCategory, renameCategory, reorder, setFeatured, setSoldOut } from "../_actions/menu";
import { ItemForm } from "./ItemForm";
import { SortableList } from "./Sortable";

export type EditorOption = { id?: string; name: string; price_cents: number; is_sold_out: boolean };
export type EditorGroup = { id?: string; name: string; min_select: number; max_select: number; options: EditorOption[] };
export type EditorItem = {
  id: string; category_id: string; name: string; description: string; price_cents: number;
  photo_path: string | null; is_active: boolean; is_sold_out: boolean; is_featured: boolean; groups: EditorGroup[];
};
export type EditorCategory = { id: string; name: string };

export function MenuEditor({ restaurantId, slug, categories: initialCats, items: initialItems }: {
  restaurantId: string; slug: string; categories: EditorCategory[]; items: EditorItem[];
}) {
  const router = useRouter();
  const [cats, setCats] = useState(initialCats);
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<{ item: EditorItem | null; categoryId: string } | null>(null);
  const [newCat, setNewCat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  // Mantém o estado local em dia quando o servidor devolve dados novos.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setCats(initialCats), [initialCats]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setItems(initialItems), [initialItems]);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, rollback?: () => void) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? "Erro");
        rollback?.();
      }
      router.refresh();
    });

  const toggleSoldOut = (item: EditorItem) => {
    const next = !item.is_sold_out;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_sold_out: next } : i)));
    act(() => setSoldOut(item.id, next), () =>
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_sold_out: !next } : i))),
    );
  };

  const toggleFeatured = (item: EditorItem) => {
    const next = !item.is_featured;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_featured: next } : i)));
    act(() => setFeatured(item.id, next), () =>
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_featured: !next } : i))),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className={ui.h1}>Cardápio</h1>
        <a href={`/${slug}`} target="_blank" className="text-sm font-semibold text-green-700 underline">Ver como cliente</a>
      </div>

      <div className="rounded-2xl border border-dashed border-green-300 bg-green-50 p-4 text-sm text-green-900">
        ⭐ Toque na estrela para mostrar o item nos <strong>Destaques</strong>, no topo do cardápio.
      </div>

      {error && <p role="alert" className={ui.error}>{error}</p>}

      <SortableList
        items={cats}
        onReorder={(next) => {
          const prev = cats;
          setCats(next);
          act(() => reorder("categories", next.map((c) => c.id)), () => setCats(prev));
        }}
      >
        {(cat, handle) => {
          const catItems = items.filter((i) => i.category_id === cat.id);
          return (
            <section className="mb-4 rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
              <header className="flex items-center gap-1 border-b border-stone-100 py-1 pr-2">
                {handle}
                <CategoryName
                  name={cat.name}
                  onSave={(name) => {
                    setCats((list) => list.map((c) => (c.id === cat.id ? { ...c, name } : c)));
                    act(() => renameCategory(cat.id, { name }));
                  }}
                />
                <button
                  type="button"
                  aria-label={`Apagar categoria ${cat.name}`}
                  onClick={() => {
                    if (catItems.length) return setError("Apague ou mova os itens desta categoria antes de apagá-la.");
                    if (confirm(`Apagar a categoria "${cat.name}"?`)) act(() => deleteCategory(cat.id));
                  }}
                  className="px-2 text-stone-400"
                >
                  🗑
                </button>
              </header>

              <SortableList
                items={catItems}
                onReorder={(next) => {
                  const prev = items;
                  setItems((list) => [...list.filter((i) => i.category_id !== cat.id), ...next]);
                  act(() => reorder("items", next.map((i) => i.id)), () => setItems(prev));
                }}
              >
                {(item, itemHandle) => {
                  const photo = mediaUrl(item.photo_path);
                  return (
                    <div className="flex items-center gap-1 border-b border-stone-100 py-2 pr-3 last:border-0">
                      {itemHandle}
                      <button type="button" onClick={() => setEditing({ item, categoryId: cat.id })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-stone-100 text-stone-400">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : "🍽️"}
                        </span>
                        <span className="min-w-0">
                          <span className={`block truncate font-semibold ${item.is_active ? "" : "text-stone-400 line-through"}`}>{item.name}</span>
                          <span className="text-sm text-stone-500">
                            {formatBRL(item.price_cents)}
                            {item.groups.length > 0 && ` · ${item.groups.length} ${item.groups.length === 1 ? "grupo" : "grupos"} de opções`}
                            {!item.is_active && " · oculto"}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.is_featured}
                        aria-label={`Destaque: ${item.name}`}
                        title="Mostrar nos destaques"
                        onClick={() => toggleFeatured(item)}
                        className={`shrink-0 rounded-full p-2 text-lg leading-none ${item.is_featured ? "text-amber-500" : "text-stone-300"}`}
                      >
                        {item.is_featured ? "★" : "☆"}
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.is_sold_out}
                        aria-label={`Esgotado: ${item.name}`}
                        onClick={() => toggleSoldOut(item)}
                        className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold ${item.is_sold_out ? "bg-red-600 text-white" : "bg-stone-100 text-stone-600"}`}
                      >
                        {item.is_sold_out ? "ESGOTADO" : "Disponível"}
                      </button>
                    </div>
                  );
                }}
              </SortableList>

              <button type="button" onClick={() => setEditing({ item: null, categoryId: cat.id })} className="w-full p-3 text-left font-semibold text-green-700">
                + Adicionar item em {cat.name}
              </button>
            </section>
          );
        }}
      </SortableList>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = newCat.trim();
          if (!name) return;
          setNewCat("");
          act(() => createCategory({ name }));
        }}
      >
        <input value={newCat} onChange={(e) => setNewCat(e.target.value)} maxLength={60} placeholder="Nova categoria (ex.: Lanches)" aria-label="Nova categoria" className={`${ui.input} mt-0`} />
        <button className={ui.primary}>Criar</button>
      </form>
      {cats.length === 0 && <p className="text-center text-stone-500">Comece criando uma categoria, como &quot;Lanches&quot; ou &quot;Bebidas&quot;.</p>}

      {editing && (
        <ItemForm
          restaurantId={restaurantId}
          categories={cats}
          item={editing.item}
          categoryId={editing.categoryId}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }}
        />
      )}
    </div>
  );
}

function CategoryName({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  return (
    <input
      value={value}
      aria-label="Nome da categoria"
      maxLength={60}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => { const v = value.trim(); if (v && v !== name) onSave(v); else setValue(name); }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className="min-w-0 flex-1 rounded-lg px-2 py-2 text-lg font-bold focus:bg-stone-50 focus:outline-none"
    />
  );
}
