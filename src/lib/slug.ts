import { RESERVED_SLUGS } from "@/lib/config";

/** "Lanche do Zé!" -> "lanche-do-ze" */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function slugError(slug: string): string | null {
  if (slug.length < 3) return "O endereço precisa ter pelo menos 3 letras.";
  if (!/^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$/.test(slug)) return "Use só letras minúsculas, números e hífen.";
  if (RESERVED_SLUGS.has(slug)) return "Esse endereço é reservado. Escolha outro.";
  return null;
}
