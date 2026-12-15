"use client";

import { useActionState, useState } from "react";
import { sendLink, verifyCode, type AuthState } from "./actions";

const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white p-3.5 text-lg";
const button = "w-full rounded-xl bg-green-700 px-4 py-3.5 text-lg font-bold text-white disabled:opacity-60";

export function LoginForm() {
  const [sent, sendAction, sending] = useActionState<AuthState, FormData>(sendLink, { step: "email" });
  const [verified, verifyAction, verifying] = useActionState<AuthState, FormData>(verifyCode, { step: "code" });
  const [changeEmail, setChangeEmail] = useState(false);
  const email = sent.email;
  const showCode = sent.step === "code" && !changeEmail;

  if (!showCode) {
    return (
      <form action={(f) => { setChangeEmail(false); sendAction(f); }} className="space-y-4">
        <label className="block">
          <span className="font-semibold">Seu e-mail</span>
          <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={email} className={input} placeholder="voce@exemplo.com" />
        </label>
        {sent.error && <p role="alert" className="text-sm font-semibold text-red-700">{sent.error}</p>}
        <button disabled={sending} className={button}>{sending ? "Enviando..." : "Receber link de acesso"}</button>
        <p className="text-center text-sm text-stone-500">Sem senha: enviamos um link e um código para o seu e-mail.</p>
      </form>
    );
  }

  return (
    <form action={verifyAction} className="space-y-4">
      <div className="rounded-xl bg-green-50 p-4 text-green-900">
        Enviamos um e-mail para <strong>{email}</strong>. Toque no link do e-mail <strong>ou</strong> digite aqui o código.
      </div>
      <input type="hidden" name="email" value={email} />
      <label className="block">
        <span className="font-semibold">Código</span>
        <input name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} required className={`${input} tracking-[0.4em]`} placeholder="000000" />
      </label>
      {verified.error && <p role="alert" className="text-sm font-semibold text-red-700">{verified.error}</p>}
      <button disabled={verifying} className={button}>{verifying ? "Entrando..." : "Entrar"}</button>
      <button type="button" onClick={() => setChangeEmail(true)} className="w-full text-sm text-stone-600 underline">
        Usar outro e-mail ou reenviar
      </button>
      <p className="text-center text-xs text-stone-500">Não chegou? Olhe na caixa de spam ou promoções.</p>
    </form>
  );
}
