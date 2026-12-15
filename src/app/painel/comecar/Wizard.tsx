"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { APP } from "@/lib/config";
import { slugify } from "@/lib/slug";
import type { OwnerRestaurant } from "@/lib/dal";
import { ui } from "@/components/ui";
import { ColorPicker } from "@/components/painel/ColorPicker";
import { HoursEditor, type HourRow } from "@/components/painel/HoursEditor";
import { ImageUpload } from "@/components/painel/ImageUpload";
import { createRestaurant, saveHours, setPublished, updateRestaurant } from "../_actions/restaurant";

const STEPS = ["Nome", "WhatsApp", "Logo e cor", "Horários", "Pronto"];

function formatPhone(n: string | null) {
  if (!n) return "";
  const d = n.replace(/^55/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
}

export function Wizard({ restaurant, initialHours }: { restaurant: OwnerRestaurant | null; initialHours: HourRow[] }) {
  const router = useRouter();
  const initialStep = !restaurant ? 0 : !restaurant.whatsapp ? 1 : initialHours.length ? 4 : 2;
  const [step, setStep] = useState(initialStep);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(restaurant?.name ?? "");
  const [slug, setSlug] = useState(restaurant?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!restaurant);
  const [whatsapp, setWhatsapp] = useState(formatPhone(restaurant?.whatsapp ?? null));
  const [address, setAddress] = useState(restaurant?.address ?? "");
  const [pix, setPix] = useState(restaurant?.pix_key ?? "");
  const [logo, setLogo] = useState<string | null>(restaurant?.logo_path ?? null);
  const [color, setColor] = useState(restaurant?.primary_color ?? APP.defaultColor);
  const [hours, setHours] = useState<HourRow[]>(
    initialHours.length ? initialHours : [1, 2, 3, 4, 5, 6, 0].map((d) => ({ weekday: d, opens_at: "18:00", closes_at: "23:00" })),
  );

  const save = (fn: () => Promise<{ ok: boolean; error?: string }>, next: () => void) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) return setError(res.error ?? "Erro");
      next();
      router.refresh();
    });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-green-700">Passo {step + 1} de {STEPS.length}</p>
        <div className="mt-2 flex gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-green-700" : "bg-stone-200"}`} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(() => (restaurant ? updateRestaurant({ name, slug }) : createRestaurant({ name, slug })), () => setStep(1)); }}>
          <h1 className={ui.h1}>Como se chama o seu negócio?</h1>
          <label className={ui.label}>
            Nome
            <input required autoFocus maxLength={80} value={name} className={ui.input} placeholder="Ex.: Lanche do Zé"
              onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
          </label>
          <label className={ui.label}>
            Endereço do seu cardápio
            <div className="mt-1 flex items-center rounded-xl border border-stone-300 bg-white pl-3">
              <span className="shrink-0 text-stone-500">{APP.domain}/</span>
              <input required value={slug} className="w-full rounded-xl p-3 text-base focus:outline-none" aria-label="Endereço"
                onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} />
            </div>
          </label>
          {error && <p className={ui.error}>{error}</p>}
          <button disabled={pending} className={`${ui.primary} w-full`}>{pending ? "Salvando..." : "Continuar"}</button>
        </form>
      )}

      {step === 1 && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(() => updateRestaurant({ whatsapp, address, pix_key: pix }), () => setStep(2)); }}>
          <h1 className={ui.h1}>Para onde vão os pedidos?</h1>
          <label className={ui.label}>
            WhatsApp que recebe os pedidos
            <input required type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={ui.input} placeholder="(11) 99999-9999" />
          </label>
          <label className={ui.label}>
            Endereço do local (opcional)
            <input maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} className={ui.input} placeholder="Rua, número - bairro" />
          </label>
          <label className={ui.label}>
            Chave Pix (opcional, vai junto no pedido)
            <input maxLength={120} value={pix} onChange={(e) => setPix(e.target.value)} className={ui.input} placeholder="CPF, CNPJ, e-mail ou celular" />
          </label>
          {error && <p className={ui.error}>{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(0)} className={ui.secondary}>Voltar</button>
            <button disabled={pending} className={`${ui.primary} flex-1`}>{pending ? "Salvando..." : "Continuar"}</button>
          </div>
        </form>
      )}

      {step === 2 && restaurant && (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(() => updateRestaurant({ logo_path: logo, primary_color: color }), () => setStep(3)); }}>
          <h1 className={ui.h1}>Deixe com a sua cara</h1>
          <ImageUpload restaurantId={restaurant.id} kind="logo" value={logo} onChange={setLogo} label="Logo (opcional)" />
          <ColorPicker value={color} onChange={setColor} />
          <div className="rounded-xl p-4 font-bold" style={{ background: color, color: "#fff" }}>Prévia: {name}</div>
          {error && <p className={ui.error}>{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className={ui.secondary}>Voltar</button>
            <button disabled={pending} className={`${ui.primary} flex-1`}>{pending ? "Salvando..." : "Continuar"}</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(() => saveHours(hours), () => setStep(4)); }}>
          <h1 className={ui.h1}>Quando você abre?</h1>
          <p className="text-stone-600">Fora desse horário o cardápio continua visível, mas não recebe pedidos.</p>
          <HoursEditor value={hours} onChange={setHours} />
          {error && <p className={ui.error}>{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className={ui.secondary}>Voltar</button>
            <button disabled={pending} className={`${ui.primary} flex-1`}>{pending ? "Salvando..." : "Continuar"}</button>
          </div>
        </form>
      )}

      {step === 4 && (
        <div className="space-y-4 text-center">
          <p className="text-5xl">🎉</p>
          <h1 className={ui.h1}>Tudo pronto para publicar!</h1>
          <p className="text-stone-600">
            Seu cardápio vai ficar em <strong>{APP.domain}/{slug}</strong>. Depois de publicar, cadastre os itens na aba Cardápio.
          </p>
          {error && <p className={ui.error}>{error}</p>}
          <button
            disabled={pending}
            onClick={() => save(() => setPublished(true), () => router.push("/painel/cardapio"))}
            className={`${ui.primary} w-full`}
          >
            {pending ? "Publicando..." : "Publicar e cadastrar itens"}
          </button>
          <button type="button" onClick={() => setStep(3)} className="text-sm text-stone-600 underline">Voltar</button>
        </div>
      )}
    </div>
  );
}
