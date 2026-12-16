"use client";

import { useEffect, useState, useTransition } from "react";
import { placeOrder } from "@/app/[slug]/actions";
import { formatBRL, parseBRL } from "@/lib/money";
import type { DeliveryZone, OrderType, PaymentMethod } from "@/lib/order/types";
import type { PublicRestaurant } from "@/lib/menu";
import { Sheet } from "./Sheet";
import { useCart } from "./cart";
import { PhoneInput } from "@/components/PhoneInput";
import { AddressFields, emptyAddress, type AddressParts } from "@/components/AddressFields";
import { composeAddress, matchZone } from "@/lib/cep";
import { maskPhone } from "@/lib/phone";

type Customer = { name: string; phone: string; addr: AddressParts; neighborhoodId: string };
const CUSTOMER_KEY = "cardapio:cliente";

const input = "mt-1 w-full rounded-xl border border-stone-200 bg-white p-3 text-base";

export function CartSheet({
  open, onClose, restaurant, zones, table, canOrder,
}: {
  open: boolean;
  onClose: () => void;
  restaurant: PublicRestaurant;
  zones: DeliveryZone[];
  table: number | null;
  canOrder: boolean;
}) {
  const cart = useCart();
  const types: { id: OrderType; label: string }[] = table
    ? [{ id: "table", label: `Mesa ${table}` }]
    : [
        ...(restaurant.accepts_delivery && zones.length ? [{ id: "delivery" as const, label: "Entrega" }] : []),
        ...(restaurant.accepts_pickup ? [{ id: "pickup" as const, label: "Retirar" }] : []),
      ];

  const [type, setType] = useState<OrderType>(types[0]?.id ?? "pickup");
  const [customer, setCustomer] = useState<Customer>({ name: "", phone: "", addr: emptyAddress, neighborhoodId: "" });
  const [cepHint, setCepHint] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("pix");
  const [changeFor, setChangeFor] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ number: number; url: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_KEY);
      if (saved) {
        const v = JSON.parse(saved);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- dados salvos do último pedido
        setCustomer((c) => ({
          name: typeof v.name === "string" ? v.name : c.name,
          phone: typeof v.phone === "string" ? maskPhone(v.phone) : c.phone,
          neighborhoodId: typeof v.neighborhoodId === "string" ? v.neighborhoodId : c.neighborhoodId,
          // versões antigas guardavam o endereço numa linha só
          addr: v.addr ? { ...emptyAddress, ...v.addr } : { ...emptyAddress, street: typeof v.address === "string" ? v.address : "" },
        }));
      }
    } catch {}
  }, []);

  const zone = zones.find((z) => z.id === customer.neighborhoodId);
  const fee = type === "delivery" ? zone?.fee_cents ?? 0 : 0;
  const total = cart.subtotalCents + fee;
  const belowMin = cart.subtotalCents < restaurant.min_order_cents;
  const set = (k: "name" | "neighborhoodId") => (e: { target: { value: string } }) => setCustomer((c) => ({ ...c, [k]: e.target.value }));
  const onCepFound = (found: { neighborhood: string }) => {
    const z = matchZone(zones, found.neighborhood);
    if (z) {
      setCustomer((c) => ({ ...c, neighborhoodId: z.id }));
      setCepHint(null);
    } else {
      setCustomer((c) => ({ ...c, neighborhoodId: "" }));
      setCepHint(
        found.neighborhood
          ? `O CEP é do bairro ${found.neighborhood}, que não está na lista. Escolha o bairro de entrega.`
          : "Escolha o seu bairro na lista.",
      );
    }
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const changeForCents = payment === "cash" && changeFor.trim() ? parseBRL(changeFor) : null;
    if (payment === "cash" && changeFor.trim() && changeForCents === null) {
      setError("Valor do troco inválido.");
      return;
    }
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
    startTransition(async () => {
      const res = await placeOrder({
        slug: restaurant.slug,
        lines: cart.lines.map(({ itemId, quantity, optionIds, note }) => ({ itemId, quantity, optionIds, note })),
        type,
        tableNumber: type === "table" ? table : null,
        customerName: customer.name,
        customerPhone: customer.phone || undefined,
        address: type === "delivery" ? composeAddress({ street: customer.addr.street, number: customer.addr.number, complement: customer.addr.complement }) : undefined,
        neighborhoodId: type === "delivery" ? customer.neighborhoodId || null : null,
        paymentMethod: payment,
        changeForCents,
        notes: notes || undefined,
        website: (document.getElementById("website") as HTMLInputElement | null)?.value || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      cart.clear();
      setDone({ number: res.orderNumber, url: res.whatsappUrl });
      window.location.href = res.whatsappUrl;
    });
  }

  if (done) {
    return (
      <Sheet open={open} onClose={() => { setDone(null); onClose(); }} title="Pedido enviado">
        <div className="space-y-4 p-6 text-center">
          <p className="text-5xl">✅</p>
          <p className="text-lg font-bold">Pedido #{done.number} registrado!</p>
          <p className="text-stone-600">
            Agora é só <strong>enviar a mensagem</strong> que abriu no WhatsApp. Se não abriu, toque no botão abaixo.
          </p>
          <a href={done.url} className="block rounded-xl bg-green-700 px-4 py-3 font-bold text-white">
            Abrir WhatsApp
          </a>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Sua sacola"
      footer={
        <button
          form="checkout"
          type="submit"
          disabled={pending || !cart.count || !canOrder || belowMin || types.length === 0}
          className="flex w-full items-center justify-between rounded-xl bg-green-700 px-4 py-3.5 font-bold text-white disabled:opacity-50"
        >
          <span>{pending ? "Enviando..." : !canOrder ? "Fechado agora" : "Enviar pelo WhatsApp"}</span>
          <span>{formatBRL(total)}</span>
        </button>
      }
    >
      <form id="checkout" onSubmit={submit} className="space-y-5 p-4">
        <ul className="divide-y divide-stone-100">
          {cart.priced.map((l) => (
            <li key={l.key} className="flex gap-3 py-3">
              <div className="flex-1">
                <p className="font-semibold">{l.name}</p>
                {l.options.map((o, i) => (
                  <p key={i} className="text-sm text-stone-500">+ {o.name}</p>
                ))}
                {l.note && <p className="text-sm text-stone-500">Obs.: {l.note}</p>}
                <p className="mt-1 font-semibold">{formatBRL(l.lineTotalCents)}</p>
              </div>
              <div className="flex h-10 items-center self-center rounded-xl border border-stone-200">
                <button type="button" className="px-3 text-lg" aria-label={`Diminuir ${l.name}`} onClick={() => cart.setQuantity(l.key, l.quantity - 1)}>
                  {l.quantity === 1 ? "🗑" : "−"}
                </button>
                <span className="w-5 text-center">{l.quantity}</span>
                <button type="button" className="px-3 text-lg" aria-label={`Aumentar ${l.name}`} onClick={() => cart.setQuantity(l.key, l.quantity + 1)}>+</button>
              </div>
            </li>
          ))}
        </ul>
        {!cart.count && <p className="py-6 text-center text-stone-500">Sua sacola está vazia.</p>}

        {cart.count > 0 && (
          <>
            {types.length > 1 && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1">
                {types.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setType(t.id)}
                    className={`rounded-lg py-2.5 font-semibold ${type === t.id ? "bg-white shadow" : "text-stone-600"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
            {types.length === 1 && <p className="rounded-xl bg-stone-100 p-3 text-center font-semibold">{types[0].label}</p>}
            {types.length === 0 && <p className="text-center text-red-700">Este restaurante ainda não está recebendo pedidos.</p>}

            <label className="block">
              <span className="text-sm font-semibold">Seu nome</span>
              <input required minLength={2} maxLength={80} autoComplete="name" value={customer.name} onChange={set("name")} className={input} />
            </label>
            {type !== "table" && (
              <label className="block">
                <span className="text-sm font-semibold">Telefone (opcional)</span>
                <PhoneInput value={customer.phone} onChange={(phone) => setCustomer((c) => ({ ...c, phone }))} className={input} />
              </label>
            )}

            {type === "delivery" && (
              <>
                <AddressFields
                  required
                  showCity={false}
                  value={customer.addr}
                  onChange={(addr) => setCustomer((c) => ({ ...c, addr }))}
                  onCepFound={onCepFound}
                  inputClass={input}
                />
                <label className="block">
                  <span className="text-sm font-semibold">Bairro</span>
                  <select required value={customer.neighborhoodId} onChange={set("neighborhoodId")} className={input}>
                    <option value="">Escolha o bairro</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.neighborhood} ({z.fee_cents ? formatBRL(z.fee_cents) : "grátis"})
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-stone-500">{cepHint ?? "Seu bairro não está na lista? Fale com o restaurante."}</span>
                </label>
              </>
            )}

            <fieldset>
              <legend className="text-sm font-semibold">Pagamento</legend>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {([["pix", "Pix"], ["card", "Cartão"], ["cash", "Dinheiro"]] as const).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setPayment(id)}
                    className={`rounded-xl border py-2.5 font-semibold ${payment === id ? "border-brand bg-brand text-brand-fg" : "border-stone-200 bg-white"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {payment === "card" && <p className="mt-1 text-xs text-stone-500">Pagamento com a maquininha na entrega ou no balcão.</p>}
              {payment === "cash" && (
                <label className="mt-2 block">
                  <span className="text-sm">Troco para quanto? (deixe vazio se não precisa)</span>
                  <input inputMode="decimal" placeholder="Ex.: 100" value={changeFor} onChange={(e) => setChangeFor(e.target.value)} className={input} />
                </label>
              )}
            </fieldset>

            <label className="block">
              <span className="text-sm font-semibold">Observação do pedido (opcional)</span>
              <textarea maxLength={300} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={input} />
            </label>

            {/* armadilha para robôs: invisível para pessoas */}
            <input id="website" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

            <dl className="space-y-1 rounded-xl bg-stone-50 p-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(cart.subtotalCents)}</dd></div>
              {type === "delivery" && (
                <div className="flex justify-between"><dt>Entrega</dt><dd>{zone ? formatBRL(fee) : "escolha o bairro"}</dd></div>
              )}
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatBRL(total)}</dd></div>
            </dl>
            {belowMin && (
              <p className="text-center text-sm text-amber-700">Pedido mínimo: {formatBRL(restaurant.min_order_cents)}</p>
            )}
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-center text-sm font-semibold text-red-700">{error}</p>}
          </>
        )}
      </form>
    </Sheet>
  );
}
