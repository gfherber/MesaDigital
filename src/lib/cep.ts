/** Consulta de CEP pelo ViaCEP (grátis, sem chave). Documentação: https://viacep.com.br */

export type CepAddress = {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  uf: string;
};

export const cepDigits = (v: string) => v.replace(/\D/g, "").slice(0, 8);

export function maskCep(v: string): string {
  const d = cepDigits(v);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** Converte a resposta do ViaCEP. Ele avisa "não encontrado" com erro: true ou erro: "true". */
export function parseViaCep(data: unknown): CepAddress | null {
  if (!data || typeof data !== "object") return null;
  const r = data as Record<string, unknown>;
  if (r.erro === true || r.erro === "true") return null;
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string).trim() : "");
  if (!s("cep") || !s("localidade")) return null;
  return { cep: s("cep"), street: s("logradouro"), neighborhood: s("bairro"), city: s("localidade"), uf: s("uf") };
}

/** Busca o CEP. Devolve null se o formato for inválido, não existir ou a consulta falhar. */
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepAddress | null> {
  const d = cepDigits(cep);
  if (d.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal });
    if (!res.ok) return null;
    return parseViaCep(await res.json());
  } catch {
    return null;
  }
}

/** "Rua X, 123, ap 2 - Bairro, Cidade/UF" (partes vazias são puladas). */
export function composeAddress(p: {
  street: string;
  number: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  uf?: string;
}): string {
  const first = [p.street, p.number, p.complement].map((x) => x?.trim()).filter(Boolean).join(", ");
  const place = [p.city?.trim(), p.uf?.trim()].filter(Boolean).join("/");
  const second = [p.neighborhood?.trim(), place].filter(Boolean).join(", ");
  return [first, second].filter(Boolean).join(" - ");
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Acha a zona de entrega cujo nome bate com o bairro do CEP (ignora acento e maiúsculas). */
export function matchZone<T extends { neighborhood: string }>(zones: T[], neighborhood: string): T | null {
  const target = fold(neighborhood);
  if (!target) return null;
  return zones.find((z) => fold(z.neighborhood) === target) ?? null;
}
