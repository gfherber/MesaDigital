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
import { createClient } from "@/lib/supabase/client";
import { PhoneInput } from "@/components/PhoneInput";
import { AddressFields, addressToText, emptyAddress } from "@/components/AddressFields";
import { formatStoredPhone } from "@/lib/phone";
import { saveHours, setPublished, updateRestaurant } from "../_actions/restaurant";

export function SettingsForm({ restaurant: r, hours: initialHours }: { restaurant: OwnerRestaurant; hours: HourRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string; where: string } | null>(null);
  const [f, setF] = useState({
    name: r.name, slug: r.slug, whatsapp: formatStoredPhone(r.whatsapp), pix_key: r.pix_key ?? "",
    primary_color: r.primary_color, logo_path: r.logo_path, cover_path: r.cover_path,
  });
  const [address, setAddress] = useState({ ...emptyAddress, street: r.address ?? "" });
  const [hours, setHours] = useState(initialHours);

  const act = (where: string, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setMsg(null);
      const res = await fn();
      setMsg(res.ok ? { ok: true, text: "Salvo!", where } : { ok: false, text: res.error ?? "Erro", where });
      router.refresh();
    });
  const feedback = (where: string) =>
    msg?.where === where && <p role="status" className={msg.ok ? ui.success : ui.error}>{msg.text}</p>;

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Ajustes</h1>

      <form className={`${ui.card} space-y-4`} onSubmit={(e) => { e.preventDefault(); act("dados", () => updateRestaurant({ ...f, address: addressToText(address) })); }}>
        <p className="font-bold">Dados do negócio</p>
        <label className={ui.label}>Nome<input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={ui.input} /></label>
        <label className={ui.label}>
          Endereço do cardápio
          <div className="mt-1 flex items-center rounded-xl border border-stone-300 bg-white pl-3">
            <span className="shrink-0 text-stone-500">{APP.domain}/</span>
            <input required value={f.slug} aria-label="Endereço" onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} className="w-full rounded-xl p-3 text-base focus:outline-none" />
          </div>
          {f.slug !== r.slug && <span className="mt-1 block text-xs font-normal text-amber-700">Atenção: o link e os QR Codes antigos vão parar de funcionar.</span>}
        </label>
        <label className={ui.label}>WhatsApp dos pedidos<PhoneInput required value={f.whatsapp} onChange={(whatsapp) => setF({ ...f, whatsapp })} className={ui.input} /></label>
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Endereço do local</legend>
          <AddressFields value={address} onChange={setAddress} inputClass={ui.input} labelClass={ui.label} />
        </fieldset>
        <label className={ui.label}>Chave Pix<input maxLength={120} value={f.pix_key} onChange={(e) => setF({ ...f, pix_key: e.target.value })} className={ui.input} /></label>
        <ImageUpload restaurantId={r.id} kind="logo" value={f.logo_path} onChange={(logo_path) => setF({ ...f, logo_path })} label="Logo" />
        <ImageUpload restaurantId={r.id} kind="cover" value={f.cover_path} onChange={(cover_path) => setF({ ...f, cover_path })} label="Foto de capa (aparece no topo do cardápio)" />
        <ColorPicker value={f.primary_color} onChange={(primary_color) => setF({ ...f, primary_color })} />
        {feedback("dados")}
        <button disabled={pending} className={`${ui.primary} w-full`}>Salvar dados</button>
      </form>

      <form className={`${ui.card} space-y-4`} onSubmit={(e) => { e.preventDefault(); act("horarios", () => saveHours(hours)); }}>
        <p className="font-bold">Horário de funcionamento</p>
        <HoursEditor value={hours} onChange={setHours} />
        {feedback("horarios")}
        <button disabled={pending} className={`${ui.primary} w-full`}>Salvar horários</button>
      </form>

      <div className={`${ui.card} space-y-3`}>
        <p className="font-bold">Publicação</p>
        <p className="text-sm text-stone-600">
          {r.status === "active" ? "Seu cardápio está no ar." : "Seu cardápio está em rascunho: só você vê."}
        </p>
        {feedback("publicar")}
        <button
          disabled={pending}
          onClick={() => act("publicar", () => setPublished(r.status !== "active"))}
          className={r.status === "active" ? `${ui.secondary} w-full` : `${ui.primary} w-full`}
        >
          {r.status === "active" ? "Tirar do ar" : "Publicar cardápio"}
        </button>
      </div>

      <button
        onClick={async () => { await createClient().auth.signOut(); router.push("/entrar"); router.refresh(); }}
        className={`${ui.secondary} w-full`}
      >
        Sair da conta
      </button>
    </div>
  );
}
