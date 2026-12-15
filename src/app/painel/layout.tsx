import Link from "next/link";
import { Suspense } from "react";
import { APP } from "@/lib/config";
import { getMyRestaurant, requireUser } from "@/lib/dal";
import { PainelNav } from "./PainelNav";

// O painel depende da sessão: renderiza no servidor a cada acesso.
export const instant = false;

export const metadata = { title: "Painel", robots: { index: false } };

async function Shell({ children }: { children: React.ReactNode }) {
  await requireUser();
  const restaurant = await getMyRestaurant();
  return (
    <div className="flex min-h-dvh flex-col pb-20">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/painel" className="min-w-0">
            <span className="block truncate font-bold">{restaurant?.name ?? APP.name}</span>
            {restaurant && (
              <span className={`text-xs font-semibold ${restaurant.status === "active" ? "text-green-700" : "text-amber-700"}`}>
                {restaurant.status === "active" ? "● Cardápio no ar" : "● Rascunho (não publicado)"}
              </span>
            )}
          </Link>
          {restaurant?.status === "active" && (
            <a href={`/${restaurant.slug}`} target="_blank" className="shrink-0 rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold">
              Ver cardápio ↗
            </a>
          )}
        </div>
      </header>
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</div>
      {restaurant && <PainelNav />}
    </div>
  );
}

export default function PainelLayout({ children }: LayoutProps<"/painel">) {
  return (
    <Suspense fallback={<div className="p-6 text-center text-stone-500">Carregando...</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
