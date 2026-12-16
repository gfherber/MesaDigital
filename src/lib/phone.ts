/**
 * Máscara de telefone brasileiro enquanto a pessoa digita.
 * "51999999999" -> "(51) 99999-9999"; "5133334444" -> "(51) 3333-4444".
 * Aceita colar com +55, espaços ou traços.
 */
export function maskPhone(input: string): string {
  let d = input.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  // celular (9 dígitos) usa 5+4; fixo (8 dígitos) usa 4+4
  const split = rest.length > 8 ? 5 : 4;
  if (rest.length <= split) return `(${ddd}) ${rest}`;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

/** Mostra um número salvo no banco ("5551999999999") com máscara. */
export function formatStoredPhone(stored: string | null | undefined): string {
  if (!stored) return "";
  return maskPhone(stored.replace(/^55(?=\d{10,11}$)/, ""));
}
