"use server";

import { z } from "zod";
import { zoneSchema } from "@/lib/validation";
import { check, invalidateMenu, ownerContext, run, type ActionResult } from "./shared";

const id = z.uuid();

export async function addZone(input: z.input<typeof zoneSchema>): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = zoneSchema.parse(input);
    const { count } = await supabase.from("delivery_zones").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id);
    check(await supabase.from("delivery_zones").insert({
      restaurant_id: restaurant.id, neighborhood: v.neighborhood, fee_cents: v.fee, position: count ?? 0,
    }));
    invalidateMenu(restaurant.slug);
  });
}

export async function updateZone(zoneId: string, input: z.input<typeof zoneSchema>): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    const v = zoneSchema.parse(input);
    check(await supabase.from("delivery_zones").update({ neighborhood: v.neighborhood, fee_cents: v.fee })
      .eq("id", id.parse(zoneId)).eq("restaurant_id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}

export async function deleteZone(zoneId: string): Promise<ActionResult> {
  return run(async () => {
    const { restaurant, supabase } = await ownerContext();
    check(await supabase.from("delivery_zones").delete().eq("id", id.parse(zoneId)).eq("restaurant_id", restaurant.id));
    invalidateMenu(restaurant.slug);
  });
}
