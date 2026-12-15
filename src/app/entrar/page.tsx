import type { Metadata } from "next";
import Link from "next/link";
import { APP } from "@/lib/config";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <Link href="/" className="text-2xl font-bold">{APP.name}</Link>
        <h1 className="mt-4 text-xl font-semibold">Entrar ou criar conta</h1>
        <p className="mt-1 text-stone-600">Teste grátis por 14 dias. Não precisa de cartão.</p>
      </div>
      <LoginForm />
    </main>
  );
}
