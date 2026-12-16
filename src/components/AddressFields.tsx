"use client";

import { useEffect, useRef, useState } from "react";
import { cepDigits, composeAddress, lookupCep, maskCep, parseAddress, type CepAddress } from "@/lib/cep";

export type AddressParts = {
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  uf: string;
};

export const emptyAddress: AddressParts = { cep: "", street: "", number: "", complement: "", neighborhood: "", city: "", uf: "" };

export const addressToText = (a: AddressParts) => composeAddress(a);

/** Endereço salvo como texto de volta em campos, para editar. */
export const addressFromText = (text: string | null | undefined): AddressParts => ({ ...emptyAddress, ...parseAddress(text) });

type Status = "idle" | "loading" | "found" | "city" | "notfound";

const HINT: Record<Status, string> = {
  idle: "Digite o CEP para preencher o endereço. Se não souber, preencha à mão.",
  loading: "Buscando endereço...",
  found: "Endereço preenchido. Confira e corrija o que estiver errado.",
  city: "Esse CEP vale para a cidade toda. Preencha a rua e o bairro.",
  notfound: "Não achamos esse CEP. Preencha o endereço à mão.",
};

/**
 * Endereço com busca pelo CEP (ViaCEP). A busca só acontece quando a pessoa digita o CEP,
 * nunca ao abrir a tela, para não apagar o que ela já corrigiu. Todos os campos são editáveis.
 */
export function AddressFields({
  value,
  onChange,
  onCepFound,
  inputClass,
  labelClass = "block text-sm font-semibold",
  required = false,
  showCity = true,
}: {
  value: AddressParts;
  onChange: (next: AddressParts) => void;
  onCepFound?: (found: CepAddress) => void;
  inputClass: string;
  labelClass?: string;
  required?: boolean;
  showCity?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const streetRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const search = useRef<AbortController | null>(null);
  const latest = useRef({ value, onChange, onCepFound });
  useEffect(() => {
    latest.current = { value, onChange, onCepFound };
  });
  useEffect(() => () => search.current?.abort(), []);

  function changeCep(raw: string) {
    const cep = maskCep(raw);
    onChange({ ...value, cep });
    search.current?.abort();
    const digits = cepDigits(cep);
    if (digits.length !== 8) {
      setStatus("idle");
      return;
    }
    const ctrl = new AbortController();
    search.current = ctrl;
    setStatus("loading");
    lookupCep(digits, ctrl.signal).then((found) => {
      if (ctrl.signal.aborted) return;
      if (!found) {
        setStatus("notfound");
        streetRef.current?.focus();
        return;
      }
      const { value: v, onChange: change, onCepFound: cb } = latest.current;
      // CEP novo é endereço novo: troca rua e bairro, mesmo que venham vazios (CEP da cidade toda)
      change({ ...v, street: found.street, neighborhood: found.neighborhood, city: found.city, uf: found.uf });
      cb?.(found);
      if (found.street) {
        setStatus("found");
        numberRef.current?.focus();
      } else {
        setStatus("city");
        streetRef.current?.focus();
      }
    });
  }

  const set = (k: keyof AddressParts) => (e: React.ChangeEvent<HTMLInputElement>) =>
    onChange({ ...value, [k]: e.target.value });

  return (
    <div className="space-y-3">
      <label className={labelClass}>
        CEP
        <input
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={value.cep}
          onChange={(e) => changeCep(e.target.value)}
          className={inputClass}
        />
        <span
          className={`mt-1 block text-xs font-normal ${status === "city" || status === "notfound" ? "text-amber-700" : "text-stone-500"}`}
          aria-live="polite"
        >
          {HINT[status]}
        </span>
      </label>
      <label className={labelClass}>
        Rua
        <input ref={streetRef} required={required} maxLength={120} autoComplete="address-line1" value={value.street} onChange={set("street")} className={inputClass} />
      </label>
      <div className="grid grid-cols-[7rem_1fr] gap-2">
        <label className={labelClass}>
          Número
          <input ref={numberRef} required={required} maxLength={10} inputMode="text" value={value.number} onChange={set("number")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Complemento
          <input maxLength={60} autoComplete="address-line2" placeholder="Apto, bloco..." value={value.complement} onChange={set("complement")} className={inputClass} />
        </label>
      </div>
      {showCity && (
        <>
          <label className={labelClass}>
            Bairro
            <input maxLength={60} value={value.neighborhood} onChange={set("neighborhood")} className={inputClass} />
          </label>
          <div className="grid grid-cols-[1fr_5rem] gap-2">
            <label className={labelClass}>
              Cidade
              <input maxLength={60} autoComplete="address-level2" value={value.city} onChange={set("city")} className={inputClass} />
            </label>
            <label className={labelClass}>
              UF
              <input
                maxLength={2}
                autoComplete="address-level1"
                value={value.uf}
                onChange={(e) => onChange({ ...value, uf: e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase() })}
                className={inputClass}
              />
            </label>
          </div>
        </>
      )}
    </div>
  );
}
