import Link from "next/link";
import { APP } from "@/lib/config";

// Landing provisória (a página de vendas completa é a Fase 4).
export default function Home() {
  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-bold">{APP.name}</h1>
      <p className="text-lg text-stone-600">{APP.tagline} Monte em 5 minutos.</p>
      <div className="flex flex-col gap-3">
        <Link href="/lanchonete-exemplo" className="rounded-xl bg-green-600 px-4 py-3 font-bold text-white">
          Ver cardápio de exemplo
        </Link>
        <Link href="/entrar" className="rounded-xl border border-stone-300 bg-white px-4 py-3 font-bold">
          Entrar no painel
        </Link>
      </div>
    </main>
  );
}
