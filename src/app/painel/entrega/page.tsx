import { requireRestaurant } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { DeliveryEditor } from "./DeliveryEditor";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

export default async function Page() {
  const r = await requireRestaurant();
  const supabase = await createClient();
  const { data } = await supabase.from("delivery_zones").select("id, neighborhood, fee_cents").eq("restaurant_id", r.id).order("position");
  return (
    <DeliveryEditor
      zones={data ?? []}
      settings={{
        accepts_delivery: r.accepts_delivery, accepts_pickup: r.accepts_pickup, accepts_table: r.accepts_table,
        min_order_cents: r.min_order_cents, delivery_minutes_min: r.delivery_minutes_min, delivery_minutes_max: r.delivery_minutes_max,
      }}
    />
  );
}
