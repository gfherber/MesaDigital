"use client";

import { useState, useTransition } from "react";
import { ui } from "@/components/ui";
import { Sheet } from "@/components/menu/Sheet";
import { ImageUpload } from "@/components/painel/ImageUpload";
import { deleteItem, saveItem } from "../_actions/menu";
import type { EditorCategory, EditorGroup, EditorItem } from "./MenuEditor";

const centsToInput = (c: number) => (c / 100).toFixed(2).replace(".", ",");

type GroupDraft = Omit<EditorGroup, "options"> & { options: { id?: string; name: string; price: string; is_sold_out: boolean }[] };

export function ItemForm({ restaurantId, categories, item, categoryId, onClose, onSaved }: {
  restaurantId: string;
  categories: EditorCategory[];
  item: EditorItem | null;
  categoryId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? centsToInput(item.price_cents) : "");
  const [category, setCategory] = useState(item?.category_id ?? categoryId);
  const [photo, setPhoto] = useState<string | null>(item?.photo_path ?? null);
  const [active, setActive] = useState(item?.is_active ?? true);
  const [groups, setGroups] = useState<GroupDraft[]>(
    (item?.groups ?? []).map((g) => ({ ...g, options: g.options.map((o) => ({ ...o, price: centsToInput(o.price_cents) })) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const setGroup = (i: number, patch: Partial<GroupDraft>) => setGroups((gs) => gs.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await saveItem(item?.id ?? null, {
        category_id: category,
        name,
        description,
        price,
        photo_path: photo,
        is_active: active,
        groups: groups.map((g) => ({
          id: g.id,
          name: g.name,
          min_select: g.min_select,
          max_select: g.max_select,
          options: g.options.map((o) => ({ id: o.id, name: o.name, price: o.price || "0", is_sold_out: o.is_sold_out })),
        })),
      });
      if (!res.ok) return setError(res.error);
      onSaved();
    });

  const remove = () =>
    item && confirm(`Apagar "${item.name}"?`) &&
    start(async () => {
      const res = await deleteItem(item.id);
      if (!res.ok) return setError(res.error);
      onSaved();
    });

  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? "Editar item" : "Novo item"}
      footer={
        <div className="space-y-2">
          {error && <p role="alert" className={ui.error}>{error}</p>}
          <div className="flex gap-2">
            {item && <button type="button" onClick={remove} disabled={pending} className={ui.danger}>Apagar</button>}
            <button type="button" onClick={submit} disabled={pending} className={`${ui.primary} flex-1`}>{pending ? "Salvando..." : "Salvar"}</button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 p-4">
        <label className={ui.label}>Nome<input autoFocus={!item} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={ui.input} placeholder="Ex.: X-Salada" /></label>
        <label className={ui.label}>Preço<input inputMode="decimal" required value={price} onChange={(e) => setPrice(e.target.value)} className={ui.input} placeholder="Ex.: 22,00" /></label>
        <label className={ui.label}>Descrição (opcional)<textarea maxLength={400} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={ui.input} placeholder="Ingredientes, tamanho..." /></label>
        <label className={ui.label}>
          Categoria
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={ui.input}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <ImageUpload restaurantId={restaurantId} kind="item" value={photo} onChange={setPhoto} label="Foto (opcional)" />
        <label className="flex items-center gap-3 font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-green-700" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Mostrar no cardápio
        </label>

        <div className="space-y-3 border-t border-stone-100 pt-4">
          <div>
            <p className="font-bold">Opções e adicionais</p>
            <p className="text-sm text-stone-500">Ex.: Tamanho (obrigatório), Borda, Adicionais.</p>
          </div>
          {groups.map((g, gi) => (
            <div key={gi} className="space-y-3 rounded-xl border border-stone-200 p-3">
              <div className="flex gap-2">
                <input value={g.name} maxLength={60} onChange={(e) => setGroup(gi, { name: e.target.value })} placeholder="Nome do grupo (ex.: Tamanho)" aria-label="Nome do grupo" className={`${ui.input} mt-0`} />
                <button type="button" aria-label="Remover grupo" onClick={() => setGroups((gs) => gs.filter((_, j) => j !== gi))} className="px-2 text-xl text-stone-400">🗑</button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-green-700" checked={g.min_select > 0}
                    onChange={(e) => setGroup(gi, { min_select: e.target.checked ? 1 : 0, max_select: Math.max(g.max_select, 1) })} />
                  Obrigatório
                </label>
                <label className="flex items-center gap-2">
                  Escolhe até
                  <input type="number" min={1} max={20} value={g.max_select} aria-label="Máximo de escolhas"
                    onChange={(e) => setGroup(gi, { max_select: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                    className="w-16 rounded-lg border border-stone-300 p-2" />
                </label>
              </div>
              {g.options.map((o, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <input value={o.name} maxLength={60} placeholder="Opção" aria-label="Nome da opção" className={`${ui.input} mt-0 flex-1`}
                    onChange={(e) => setGroup(gi, { options: g.options.map((x, j) => (j === oi ? { ...x, name: e.target.value } : x)) })} />
                  <input value={o.price} inputMode="decimal" placeholder="+0,00" aria-label="Preço extra" className={`${ui.input} mt-0 w-24`}
                    onChange={(e) => setGroup(gi, { options: g.options.map((x, j) => (j === oi ? { ...x, price: e.target.value } : x)) })} />
                  <button type="button" aria-label="Remover opção" onClick={() => setGroup(gi, { options: g.options.filter((_, j) => j !== oi) })} className="px-1 text-xl text-stone-400">×</button>
                </div>
              ))}
              <button type="button" onClick={() => setGroup(gi, { options: [...g.options, { name: "", price: "", is_sold_out: false }] })} className="text-sm font-semibold text-green-700">
                + Opção
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setGroups((gs) => [...gs, { name: "", min_select: 0, max_select: 1, options: [{ name: "", price: "", is_sold_out: false }] }])} className={`${ui.secondary} w-full`}>
            + Adicionar grupo de opções
          </button>
        </div>
      </div>
    </Sheet>
  );
}
