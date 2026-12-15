/** Formata centavos como "R$ 1.234,56" (com espaço normal, seguro para WhatsApp). */
export function formatBRL(cents: number): string {
  const value = (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `R$ ${value}`;
}

/**
 * Converte o que o dono (ou a IA) digitou em centavos.
 * Aceita: 7 | "7" | "R$ 7" | "7,00" | "7.00" | "7,5" | "1.234,56" | "1,234.56" | "22 reais"
 * Devolve null se não houver um número válido.
 */
export function parseBRL(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    return Math.round(input * 100);
  }
  let s = input.trim().toLowerCase().replace(/r\$|reais|real|brl/g, "").replace(/\s+/g, "");
  if (!/\d/.test(s)) return null;
  if (s.startsWith("-")) return null;
  s = s.replace(/[^\d.,]/g, "");

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart: string;
  let decPart = "";

  if (lastComma >= 0 && lastDot >= 0) {
    // os dois aparecem: o último é o separador decimal
    const decSep = lastComma > lastDot ? "," : ".";
    const idx = Math.max(lastComma, lastDot);
    intPart = s.slice(0, idx).replace(/[.,]/g, "");
    decPart = s.slice(idx + 1);
    if (decSep && decPart.length > 2) return null;
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? "," : ".";
    const parts = s.split(sep);
    const tail = parts[parts.length - 1];
    if (parts.length === 2 && tail.length >= 1 && tail.length <= 2) {
      intPart = parts[0];
      decPart = tail;
    } else if (sep === "." && parts.slice(1).every((p) => p.length === 3)) {
      // ponto como separador de milhar: 1.234 ou 1.234.567
      // (vírgula com 3 casas, como "7,999", é ambígua no Brasil: recusamos)
      intPart = parts.join("");
    } else {
      return null;
    }
  } else {
    intPart = s;
  }

  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(decPart)) return null;
  if (intPart === "" && decPart === "") return null;
  const cents = Number(intPart || "0") * 100 + Number((decPart + "00").slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}
