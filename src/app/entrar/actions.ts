"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";

export type AuthState = { step: "email" | "code"; email?: string; error?: string; info?: string };

const emailSchema = z.email("Digite um e-mail válido.").max(200);

export async function sendLink(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = emailSchema.safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { step: "email", error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${SITE_URL}/auth/callback?next=/painel`, shouldCreateUser: true },
  });
  if (error) {
    console.error("signInWithOtp", error.message);
    const tooMany = error.status === 429 || /rate|seconds/i.test(error.message);
    return {
      step: "email",
      error: tooMany ? "Muitas tentativas. Espere um minuto e tente de novo." : "Não conseguimos enviar o e-mail. Tente de novo.",
    };
  }
  return { step: "code", email: parsed.data };
}

export async function verifyCode(_: AuthState, form: FormData): Promise<AuthState> {
  const email = emailSchema.safeParse(String(form.get("email") ?? ""));
  const token = String(form.get("token") ?? "").replace(/\D/g, "");
  if (!email.success) return { step: "email", error: "Digite seu e-mail de novo." };
  if (token.length < 6 || token.length > 10) return { step: "code", email: email.data, error: "O código tem 6 números." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token, type: "email" });
  if (error) return { step: "code", email: email.data, error: "Código inválido ou vencido. Peça um novo." };
  redirect("/painel");
}
