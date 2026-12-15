import "server-only";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getMyRestaurant, getUser } from "@/lib/dal";
import { menuTag } from "@/lib/menu";
import { createClient } from "@/lib/supabase/server";

export type ActionResult<T = void> = { ok: true; data?: T } | { ok: false; error: string };

export class ActionError extends Error {}

/** Garante usuário logado com restaurante e devolve o cliente com RLS. */
export async function ownerContext() {
  const user = await getUser();
  if (!user) throw new ActionError("Sua sessão expirou. Entre de novo.");
  const restaurant = await getMyRestaurant();
  if (!restaurant) throw new ActionError("Cadastre seu restaurante primeiro.");
  const supabase = await createClient();
  return { user, restaurant, supabase };
}

/** Renova o cache da página pública (e do painel) depois de uma alteração. */
export function invalidateMenu(...slugs: string[]) {
  for (const s of new Set(slugs)) updateTag(menuTag(s));
}

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Confira os dados.";
}

/** Executa a ação e transforma erros em mensagens amigáveis. */
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: firstIssue(e) };
    const pg = e as { code?: string; message?: string };
    if (pg?.code === "23505") return { ok: false, error: "Já existe um cadastro com esse nome." };
    console.error("painel action", e);
    return { ok: false, error: "Algo deu errado. Tente de novo." };
  }
}

export function check<T extends { error: unknown }>(res: T): T {
  if (res.error) throw res.error;
  return res;
}
