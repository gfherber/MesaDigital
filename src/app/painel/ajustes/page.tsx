import { requireRestaurant } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./SettingsForm";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

export default async function Page() {
  const r = await requireRestaurant();
  const supabase = await createClient();
  const { data } = await supabase.from("business_hours").select("weekday, opens_at, closes_at").eq("restaurant_id", r.id);
  const hours = (data ?? []).map((h) => ({ weekday: h.weekday, opens_at: h.opens_at.slice(0, 5), closes_at: h.closes_at.slice(0, 5) }));
  return <SettingsForm restaurant={r} hours={hours} />;
}
