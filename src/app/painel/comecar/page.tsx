import { redirect } from "next/navigation";
import { getMyRestaurant, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { Wizard } from "./Wizard";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

export default async function Page() {
  await requireUser();
  const restaurant = await getMyRestaurant();
  if (restaurant?.status === "active") redirect("/painel");
  let hours: { weekday: number; opens_at: string; closes_at: string }[] = [];
  if (restaurant) {
    const supabase = await createClient();
    const { data } = await supabase.from("business_hours").select("weekday, opens_at, closes_at").eq("restaurant_id", restaurant.id);
    hours = (data ?? []).map((h) => ({ ...h, opens_at: h.opens_at.slice(0, 5), closes_at: h.closes_at.slice(0, 5) }));
  }
  return <Wizard restaurant={restaurant} initialHours={hours} />;
}
