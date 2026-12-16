"use client";

import { maskPhone } from "@/lib/phone";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (masked: string) => void;
};

/** Campo de telefone que já formata enquanto digita: (51) 99999-9999. */
export function PhoneInput({ value, onChange, ...rest }: Props) {
  return (
    <input
      {...rest}
      type="tel"
      inputMode="numeric"
      autoComplete={rest.autoComplete ?? "tel-national"}
      maxLength={15}
      placeholder={rest.placeholder ?? "(51) 99999-9999"}
      value={value}
      onChange={(e) => onChange(maskPhone(e.target.value))}
    />
  );
}
