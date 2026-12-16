"use client";

import { useEffect, useRef, useState } from "react";
import { cepDigits, composeAddress, lookupCep, maskCep, type CepAddress } from "@/lib/cep";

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

/**
 * Endereço com busca pelo CEP (ViaCEP): ao completar 8 dígitos, preenche rua, bairro e cidade
 * e leva o cursor para o número. Tudo continua editável.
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
  const [status, setStatus] = useState<"idle" | "loading" | "notfound">("idle");
  const numberRef = useRef<HTMLInputElement>(null);
  const latest = useRef({ value, onChange, onCepFound });
  useEffect(() => {
    latest.current = { value, onChange, onCepFound };
  });

  const digits = cepDigits(value.cep);
  useEffect(() => {
    if (digits.length !== 8) return;
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- indicador da busca externa
    setStatus("loading");
    lookupCep(digits, ctrl.signal).then((found) => {
      if (ctrl.signal.aborted) return;
      if (!found) return setStatus("notfound");
      setStatus("idle");
      const { value: v, onChange: change, onCepFound: cb } = latest.current;
      change({
        ...v,
        street: found.street || v.street,
        neighborhood: found.neighborhood || v.neighborhood,
        city: found.city,
        uf: found.uf,
      });
      cb?.(found);
      numberRef.current?.focus();
    });
    return () => ctrl.abort();
  }, [digits]);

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
          onChange={(e) => onChange({ ...value, cep: maskCep(e.target.value) })}
          className={inputClass}
        />
        <span className="mt-1 block text-xs font-normal text-stone-500" aria-live="polite">
          {status === "loading"
            ? "Buscando endereço..."
            : status === "notfound"
              ? "CEP não encontrado. Preencha o endereço abaixo."
              : "Digite o CEP para preencher o endereço."}
        </span>
      </label>
      <label className={labelClass}>
        Rua
        <input required={required} maxLength={120} autoComplete="address-line1" value={value.street} onChange={set("street")} className={inputClass} />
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
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}>
            Bairro
            <input maxLength={60} value={value.neighborhood} onChange={set("neighborhood")} className={inputClass} />
          </label>
          <label className={labelClass}>
            Cidade/UF
            <input
              maxLength={60}
              value={[value.city, value.uf].filter(Boolean).join("/")}
              onChange={(e) => {
                const [city, uf = ""] = e.target.value.split("/");
                onChange({ ...value, city, uf });
              }}
              className={inputClass}
            />
          </label>
        </div>
      )}
    </div>
  );
}
