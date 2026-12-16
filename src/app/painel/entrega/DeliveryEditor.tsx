"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatBRL } from "@/lib/money";
import { ui } from "@/components/ui";
import { updateRestaurant } from "../_actions/restaurant";
import { addZone, deleteZone, updateZone } from "../_actions/zones";

type Zone = { id: string; neighborhood: string; fee_cents: number };
type Settings = {
  accepts_delivery: boolean; accepts_pickup: boolean; accepts_table: boolean; min_order_cents: number;
  delivery_minutes_min: number | null; delivery_minutes_max: number | null;
};
const minutes = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\D/g, "")));
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export function DeliveryEditor({ zones, settings }: { zones: Zone[]; settings: Settings }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [s, setS] = useState({ accepts_delivery: settings.accepts_delivery, accepts_pickup: settings.accepts_pickup, accepts_table: settings.accepts_table });
  const [time, setTime] = useState({ min: settings.delivery_minutes_min?.toString() ?? "", max: settings.delivery_minutes_max?.toString() ?? "" });
  const [minOrder, setMinOrder] = useState(money(settings.min_order_cents));
  const [hood, setHood] = useState("");
  const [fee, setFee] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, onOk?: () => void) =>
    start(async () => {
      setError(null);
      setSaved(false);
      const res = await fn();
      if (!res.ok) return setError(res.error ?? "Erro");
      onOk?.();
      router.refresh();
    });

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Entrega e retirada</h1>
      {error && <p role="alert" className={ui.error}>{error}</p>}

      <form
        className={`${ui.card} space-y-3`}
        onSubmit={(e) => { e.preventDefault(); act(() => updateRestaurant({ ...s, min_order_cents: minOrder || "0", delivery_minutes_min: minutes(time.min), delivery_minutes_max: minutes(time.max) }), () => setSaved(true)); }}
      >
        <p className="font-bold">Como o cliente pode pedir</p>
        {([
          ["accepts_delivery", "Entrega (delivery)"],
          ["accepts_pickup", "Retirada no balcão"],
          ["accepts_table", "Pedido na mesa (pelo QR Code)"],
        ] as const).map(([k, label]) => (
          <label key={k} className="flex items-center gap-3">
            <input type="checkbox" className="h-5 w-5 accent-green-700" checked={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} />
            {label}
          </label>
        ))}
        <label className={ui.label}>
          Pedido mínimo (0 para não ter)
          <input inputMode="decimal" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className={ui.input} />
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">Tempo de entrega (aparece no topo do cardápio)</legend>
          <div className="mt-1 flex items-center gap-2">
            <input inputMode="numeric" aria-label="Tempo mínimo em minutos" placeholder="30" maxLength={3} value={time.min}
              onChange={(e) => setTime({ ...time, min: e.target.value.replace(/\D/g, "") })} className="w-20 rounded-xl border border-stone-300 bg-white p-3 text-center text-base focus:border-stone-900 focus:outline-none" />
            <span>a</span>
            <input inputMode="numeric" aria-label="Tempo máximo em minutos" placeholder="45" maxLength={3} value={time.max}
              onChange={(e) => setTime({ ...time, max: e.target.value.replace(/\D/g, "") })} className="w-20 rounded-xl border border-stone-300 bg-white p-3 text-center text-base focus:border-stone-900 focus:outline-none" />
            <span>min</span>
          </div>
        </fieldset>
        {saved && <p className={ui.success}>Salvo!</p>}
        <button disabled={pending} className={`${ui.primary} w-full`}>Salvar</button>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold">Bairros atendidos</h2>
          <p className="text-sm text-stone-500">O cliente escolhe o bairro e a taxa entra no total. Use 0 para entrega grátis.</p>
        </div>
        {s.accepts_delivery && zones.length === 0 && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Cadastre pelo menos um bairro para o cliente conseguir pedir entrega.</p>
        )}
        <ul className="space-y-2">
          {zones.map((z) => (
            <li key={z.id} className={ui.card}>
              {editing === z.id ? (
                <ZoneForm
                  initial={{ neighborhood: z.neighborhood, fee: money(z.fee_cents) }}
                  pending={pending}
                  submitLabel="Salvar"
                  onCancel={() => setEditing(null)}
                  onSubmit={(v) => act(() => updateZone(z.id, v), () => setEditing(null))}
                />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => setEditing(z.id)} className="flex-1 text-left">
                    <span className="font-semibold">{z.neighborhood}</span>
                    <span className="block text-sm text-stone-500">{z.fee_cents ? formatBRL(z.fee_cents) : "Grátis"}</span>
                  </button>
                  <button type="button" aria-label={`Apagar ${z.neighborhood}`} disabled={pending}
                    onClick={() => confirm(`Apagar o bairro ${z.neighborhood}?`) && act(() => deleteZone(z.id))} className="px-2 text-stone-400">🗑</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className={ui.card}>
          <ZoneForm
            initial={{ neighborhood: hood, fee }}
            key={zones.length}
            pending={pending}
            submitLabel="Adicionar bairro"
            onSubmit={(v) => act(() => addZone(v), () => { setHood(""); setFee(""); })}
          />
        </div>
      </section>
    </div>
  );
}

function ZoneForm({ initial, onSubmit, onCancel, pending, submitLabel }: {
  initial: { neighborhood: string; fee: string };
  onSubmit: (v: { neighborhood: string; fee: string }) => void;
  onCancel?: () => void;
  pending: boolean;
  submitLabel: string;
}) {
  const [neighborhood, setNeighborhood] = useState(initial.neighborhood);
  const [fee, setFee] = useState(initial.fee);
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); onSubmit({ neighborhood, fee: fee || "0" }); }}>
      <div className="flex gap-2">
        <input required maxLength={80} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Bairro" aria-label="Bairro" className={`${ui.input} mt-0 flex-1`} />
        <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Taxa" aria-label="Taxa de entrega" className={`${ui.input} mt-0 w-24`} />
      </div>
      <div className="flex gap-2">
        {onCancel && <button type="button" onClick={onCancel} className={ui.secondary}>Cancelar</button>}
        <button disabled={pending} className={`${ui.primary} flex-1`}>{submitLabel}</button>
      </div>
    </form>
  );
}
