import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { SITE_URL } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const { data } = await createPublicClient().from("restaurants").select("slug").eq("status", "active").limit(5000);
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    ...(data ?? []).map((r) => ({ url: `${SITE_URL}/${r.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
