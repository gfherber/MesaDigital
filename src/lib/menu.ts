import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createPublicClient } from "@/lib/supabase/public";
import type { BusinessHour } from "@/lib/hours";
import type { DeliveryZone, MenuItem } from "@/lib/order/types";

export type PublicRestaurant = {
  id: string;
  slug: string;
  name: string;
  logo_path: string | null;
  primary_color: string;
  whatsapp: string | null;
  address: string | null;
  pix_key: string | null;
  timezone: string;
  accepts_delivery: boolean;
  accepts_pickup: boolean;
  accepts_table: boolean;
  min_order_cents: number;
  cover_path: string | null;
  delivery_minutes_min: number | null;
  delivery_minutes_max: number | null;
};

export type PublicMenu = {
  restaurant: PublicRestaurant;
  categories: { id: string; name: string }[];
  items: MenuItem[];
  hours: BusinessHour[];
  zones: DeliveryZone[];
};

export const RESTAURANT_PUBLIC_COLUMNS =
  "id, slug, name, logo_path, primary_color, whatsapp, address, pix_key, timezone, accepts_delivery, accepts_pickup, accepts_table, min_order_cents, " +
  "cover_path, delivery_minutes_min, delivery_minutes_max";

export const menuTag = (slug: string) => `menu:${slug}`;

type Row = Record<string, unknown>;
const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/**
 * Lê o cardápio completo de um restaurante ATIVO.
 * Usado pela página pública (em cache) e pelo servidor ao fechar o pedido (sem cache).
 */
export async function loadMenu(supabase: SupabaseClient, slug: string): Promise<PublicMenu | null> {
  const { data: restaurant, error } = await supabase
    .from("restaurants")
    .select(RESTAURANT_PUBLIC_COLUMNS)
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle<PublicRestaurant>();
  if (error) throw error;
  if (!restaurant) return null;

  const rid = restaurant.id;
  const [cats, items, hours, zones] = await Promise.all([
    supabase.from("categories").select("id, name, position").eq("restaurant_id", rid).order("position"),
    supabase
      .from("items")
      .select(
        "id, category_id, name, description, price_cents, photo_path, is_sold_out, is_featured, position, " +
          "item_option_groups(id, name, min_select, max_select, position, " +
          "item_options(id, name, price_delta_cents, is_sold_out, position))",
      )
      .eq("restaurant_id", rid)
      .eq("is_active", true)
      .order("position"),
    supabase.from("business_hours").select("weekday, opens_at, closes_at").eq("restaurant_id", rid),
    supabase
      .from("delivery_zones")
      .select("id, neighborhood, fee_cents, position")
      .eq("restaurant_id", rid)
      .eq("is_active", true)
      .order("position"),
  ]);
  for (const r of [cats, items, hours, zones]) if (r.error) throw r.error;

  const menuItems: MenuItem[] = ((items.data ?? []) as unknown as Row[]).map((i) => ({
    id: i.id as string,
    category_id: i.category_id as string,
    name: i.name as string,
    description: (i.description as string | null) ?? null,
    price_cents: i.price_cents as number,
    photo_path: (i.photo_path as string | null) ?? null,
    is_sold_out: i.is_sold_out as boolean,
    is_featured: i.is_featured === true,
    groups: ((i.item_option_groups as Row[]) ?? [])
      .map((g) => ({
        id: g.id as string,
        name: g.name as string,
        min_select: g.min_select as number,
        max_select: g.max_select as number,
        position: g.position as number,
        options: ((g.item_options as Row[]) ?? [])
          .map((o) => ({
            id: o.id as string,
            name: o.name as string,
            price_delta_cents: o.price_delta_cents as number,
            is_sold_out: o.is_sold_out as boolean,
            position: o.position as number,
          }))
          .sort(byPosition)
          .map(({ id, name, price_delta_cents, is_sold_out }) => ({ id, name, price_delta_cents, is_sold_out })),
      }))
      .sort(byPosition)
      .map(({ id, name, min_select, max_select, options }) => ({ id, name, min_select, max_select, options })),
  }));

  return {
    restaurant,
    categories: (cats.data ?? []).map(({ id, name }) => ({ id, name })),
    items: menuItems,
    hours: (hours.data ?? []) as BusinessHour[],
    zones: (zones.data ?? []).map(({ id, neighborhood, fee_cents }) => ({ id, neighborhood, fee_cents })),
  };
}

/** Versão em cache para a página pública. Invalidada pela tag quando o dono edita. */
export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(menuTag(slug));
  return loadMenu(createPublicClient(), slug);
}
