"use server";

import { z } from "zod";
import { categorySchema, itemSchema } from "@/lib/validation";
import { ActionError, check, invalidateMenu, ownerContext, run, type ActionResult } from "./shared";

const id = z.uuid();

export async function createCategory(input: z.input<typeof categorySchema>): Promise<ActionResult<string>> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = categorySchema.parse(input);
    const { data: last } = await supabase
      .from("categories").select("position").eq("restaurant_id", restaurant.id)
      .order("position", { ascending: false }).limit(1).maybeSingle();
    const { data } = check(
      await supabase.from("categories")
        .insert({ restaurant_id: restaurant.id, name: v.name, position: (last?.position ?? -1) + 1 })
        .select("id").single(),
    );
    invalidateMenu(restaurant.slug);
    return data!.id as string;
  });
}

export async function renameCategory(categoryId: string, input: z.input<typeof categorySchema>): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = categorySchema.parse(input);
    check(await supabase.from("categories").update({ name: v.name }).eq("id", id.parse(categoryId)).eq("restaurant_id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const { count } = await supabase.from("items").select("id", { count: "exact", head: true }).eq("category_id", id.parse(categoryId));
    if (count) throw new ActionError("Apague ou mova os itens desta categoria antes de apagá-la.");
    check(await supabase.from("categories").delete().eq("id", categoryId).eq("restaurant_id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}

export async function reorder(table: "categories" | "items" | "delivery_zones", ids: string[]): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const parsed = z.array(id).max(500).parse(ids);
    if (!["categories", "items", "delivery_zones"].includes(table)) throw new ActionError("Tabela inválida.");
    check(await supabase.rpc("reorder_rows", { p_table: table, p_restaurant_id: restaurant.id, p_ids: parsed }));
    invalidateMenu(restaurant.slug);
  });
}

export async function saveItem(itemId: string | null, input: z.input<typeof itemSchema>): Promise<ActionResult<string>> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = itemSchema.parse(input);
    const payload = {
      category_id: v.category_id,
      name: v.name,
      description: v.description,
      price_cents: v.price,
      photo_path: v.photo_path,
      is_active: v.is_active,
      groups: v.groups.map((g) => ({
        id: g.id ?? null,
        name: g.name,
        min_select: g.min_select,
        max_select: Math.min(g.max_select, g.options.length),
        options: g.options.map((o) => ({ id: o.id ?? null, name: o.name, price_cents: o.price, is_sold_out: o.is_sold_out })),
      })),
    };
    const { data } = check(
      await supabase.rpc("save_item", {
        p_item_id: itemId ? id.parse(itemId) : null,
        p_restaurant_id: restaurant.id,
        p_item: payload,
      }),
    );
    invalidateMenu(restaurant.slug);
    return data as string;
  });
}

export async function deleteItem(itemId: string): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    check(await supabase.from("items").delete().eq("id", id.parse(itemId)).eq("restaurant_id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}

/** Botão "esgotado" de um toque. */
export async function setSoldOut(itemId: string, soldOut: boolean): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    check(
      await supabase.from("items").update({ is_sold_out: z.boolean().parse(soldOut) })
        .eq("id", id.parse(itemId)).eq("restaurant_id", restaurant.id),
    );
    invalidateMenu(restaurant.slug);
  });
}

/** Liga/desliga o destaque do item (faixa "Destaques" no topo do cardápio). */
export async function setFeatured(itemId: string, featured: boolean): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    check(
      await supabase.from("items").update({ is_featured: z.boolean().parse(featured) })
        .eq("id", id.parse(itemId)).eq("restaurant_id", restaurant.id),
    );
    invalidateMenu(restaurant.slug);
  });
}
