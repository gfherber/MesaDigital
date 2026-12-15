"use server";

import { z } from "zod";
import { getUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { hoursSchema, restaurantCreateSchema, restaurantUpdateSchema } from "@/lib/validation";
import { ActionError, check, invalidateMenu, ownerContext, run, type ActionResult } from "./shared";

export async function createRestaurant(input: z.input<typeof restaurantCreateSchema>): Promise<ActionResult> {
  return run(async () => {
    const user = await getUser();
    if (!user) throw new ActionError("Sua sessão expirou. Entre de novo.");
    const v = restaurantCreateSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.from("restaurants").insert({ owner_id: user.id, name: v.name, slug: v.slug });
    if (error?.code === "23505") {
      const { data } = await supabase.from("restaurants").select("id").eq("owner_id", user.id).maybeSingle();
      throw new ActionError(data ? "Você já tem um restaurante cadastrado." : "Esse endereço já está em uso. Escolha outro.");
    }
    if (error) throw error;
  });
}

export async function updateRestaurant(input: z.input<typeof restaurantUpdateSchema>): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = restaurantUpdateSchema.parse(input);
    if (Object.keys(v).length === 0) return;
    const { error } = await supabase.from("restaurants").update(v).eq("id", restaurant.id);
    if (error?.code === "23505") throw new ActionError("Esse endereço já está em uso. Escolha outro.");
    if (error) throw error;
    invalidateMenu(restaurant.slug, v.slug ?? restaurant.slug);
  });
}

export async function saveHours(input: z.input<typeof hoursSchema>): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const hours = hoursSchema.parse(input);
    check(await supabase.rpc("replace_business_hours", { p_restaurant_id: restaurant.id, p_hours: hours }));
    invalidateMenu(restaurant.slug);
  });
}

/** Coloca o cardápio no ar (ou tira). Exige WhatsApp cadastrado. */
export async function setPublished(published: boolean): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    if (published && !restaurant.whatsapp) throw new ActionError("Cadastre o WhatsApp antes de publicar.");
    check(await supabase.from("restaurants").update({ status: published ? "active" : "draft" }).eq("id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}
