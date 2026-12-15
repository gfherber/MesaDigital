import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MenuView } from "@/components/menu/MenuView";
import { brandColors } from "@/lib/color";
import { getPublicMenu } from "@/lib/menu";
import { RESERVED_SLUGS } from "@/lib/config";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const menu = RESERVED_SLUGS.has(slug) ? null : await getPublicMenu(slug);
  if (!menu) return { title: "Cardápio não encontrado", robots: { index: false } };
  const r = menu.restaurant;
  const description = `Veja o cardápio de ${r.name} e faça seu pedido pelo WhatsApp.${r.address ? ` ${r.address}.` : ""}`;
  return {
    title: `${r.name} - Cardápio e pedidos`,
    description,
    alternates: { canonical: `/${r.slug}` },
    openGraph: { title: `${r.name} - Cardápio`, description, type: "website", url: `/${r.slug}`, locale: "pt_BR" },
    twitter: { card: "summary_large_image" },
  };
}

async function Menu({ params }: { params: PageProps<"/[slug]">["params"] }) {
  const { slug } = await params;
  if (RESERVED_SLUGS.has(slug)) notFound();
  const menu = await getPublicMenu(slug);
  if (!menu) notFound();
  const { brand, fg } = brandColors(menu.restaurant.primary_color);
  return (
    <div style={{ "--brand": brand, "--brand-fg": fg } as React.CSSProperties} className="flex flex-1 flex-col">
      <MenuView menu={menu} />
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse">
      <div className="h-32 bg-stone-300" />
      <div className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-stone-200" />
        ))}
      </div>
    </div>
  );
}

export default function Page({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <Menu params={params} />
    </Suspense>
  );
}
