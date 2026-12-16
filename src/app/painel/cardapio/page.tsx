import { requireRestaurant } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { MenuEditor, type EditorCategory, type EditorItem } from "./MenuEditor";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

type Row = Record<string, unknown>;

export default async function Page() {
  const r = await requireRestaurant();
  const supabase = await createClient();
  const [{ data: cats }, { data: items }] = await Promise.all([
    supabase.from("categories").select("id, name, position").eq("restaurant_id", r.id).order("position"),
    supabase
      .from("items")
      .select("id, category_id, name, description, price_cents, photo_path, is_active, is_sold_out, is_featured, position, item_option_groups(id, name, min_select, max_select, position, item_options(id, name, price_delta_cents, is_sold_out, position))")
      .eq("restaurant_id", r.id)
      .order("position"),
  ]);

  const pos = (a: Row, b: Row) => (a.position as number) - (b.position as number);
  const editorItems: EditorItem[] = ((items ?? []) as Row[]).map((i) => ({
    id: i.id as string,
    category_id: i.category_id as string,
    name: i.name as string,
    description: (i.description as string) ?? "",
    price_cents: i.price_cents as number,
    photo_path: (i.photo_path as string) ?? null,
    is_active: i.is_active as boolean,
    is_sold_out: i.is_sold_out as boolean,
    is_featured: i.is_featured === true,
    groups: ((i.item_option_groups as Row[]) ?? []).sort(pos).map((g) => ({
      id: g.id as string,
      name: g.name as string,
      min_select: g.min_select as number,
      max_select: g.max_select as number,
      options: ((g.item_options as Row[]) ?? []).sort(pos).map((o) => ({
        id: o.id as string,
        name: o.name as string,
        price_cents: o.price_delta_cents as number,
        is_sold_out: o.is_sold_out as boolean,
      })),
    })),
  }));
  const categories: EditorCategory[] = (cats ?? []).map((c) => ({ id: c.id, name: c.name }));

  return <MenuEditor restaurantId={r.id} slug={r.slug} categories={categories} items={editorItems} />;
}
