import { requireRestaurant } from "@/lib/dal";
import { APP } from "@/lib/config";
import { SITE_URL, mediaUrl } from "@/lib/env";
import { QrGenerator } from "./QrGenerator";

// Depende da sessão do dono: renderiza na hora do acesso.
export const instant = false;

export default async function Page() {
  const r = await requireRestaurant();
  return (
    <QrGenerator
      restaurantName={r.name}
      menuUrl={`${SITE_URL}/${r.slug}`}
      displayUrl={`${APP.domain}/${r.slug}`}
      color={r.primary_color}
      logoUrl={mediaUrl(r.logo_path)}
      acceptsTable={r.accepts_table}
    />
  );
}
