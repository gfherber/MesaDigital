/** Leitura central das variáveis de ambiente públicas. */
/**
 * Aceita a URL do projeto como o painel do Supabase mostra em qualquer lugar:
 * "https://ref.supabase.co", com barra no fim ou com "/rest/v1" (Data API).
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/(rest|auth|storage)\/v1$/, "");
}

export const SUPABASE_URL = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * URL pública de um arquivo do bucket "media".
 * Caminhos que começam com "/" são arquivos do próprio site (fotos da loja de demonstração).
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("/") && !path.startsWith("//")) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}
