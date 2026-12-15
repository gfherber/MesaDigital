import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl">🍔</p>
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-stone-600">Confira se o endereço do cardápio está certo. Se o problema continuar, fale com o restaurante.</p>
      <Link href="/" className="rounded-xl bg-stone-900 px-4 py-3 font-semibold text-white">Ir para o início</Link>
    </main>
  );
}
