import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type OwnerRestaurant = {
  id: string;
  slug: string;
  name: string;
  logo_path: string | null;
  primary_color: string;
  whatsapp: string | null;
  address: string | null;
  pix_key: string | null;
  timezone: string;
  status: "draft" | "active";
  accepts_delivery: boolean;
  accepts_pickup: boolean;
  accepts_table: boolean;
  min_order_cents: number;
  cover_path: string | null;
  delivery_minutes_min: number | null;
  delivery_minutes_max: number | null;
};

export const OWNER_RESTAURANT_COLUMNS =
  "id, slug, name, logo_path, primary_color, whatsapp, address, pix_key, timezone, status, accepts_delivery, accepts_pickup, accepts_table, min_order_cents, " +
  "cover_path, delivery_minutes_min, delivery_minutes_max";

/** Usuário logado (verificado no servidor) ou null. */
export const getUser = cache(async () => {
  // A validação do token lê o relógio: isso só pode acontecer na hora do acesso.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub as string, email: (claims.email as string | undefined) ?? "" };
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/entrar");
  return user;
}

/** Restaurante do dono logado (o RLS garante que só volta o dele). */
export const getMyRestaurant = cache(async (): Promise<OwnerRestaurant | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("restaurants")
    .select(OWNER_RESTAURANT_COLUMNS)
    .eq("owner_id", user.id)
    .maybeSingle<OwnerRestaurant>();
  return data;
});

export async function requireRestaurant() {
  await requireUser();
  const r = await getMyRestaurant();
  if (!r) redirect("/painel/comecar");
  return r;
}
