import { describe, expect, it } from "vitest";
import { formatBRL, parseBRL } from "@/lib/money";

describe("formatBRL", () => {
  it("formata centavos em reais", () => {
    expect(formatBRL(700)).toBe("R$ 7,00");
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(0)).toBe("R$ 0,00");
  });
});

describe("parseBRL", () => {
  it.each([
    ["R$ 7", 700], ["7", 700], ["7,00", 700], ["7.00", 700], ["7,5", 750], ["7.5", 750],
    ["R$7,90", 790], ["22 reais", 2200], ["1.234,56", 123456], ["1,234.56", 123456],
    ["1.234", 123400], ["R$ 0,99", 99], [" 12 ", 1200], [",50", 50],
  ])("%s -> %i", (input, cents) => {
    expect(parseBRL(input)).toBe(cents);
  });

  it("aceita número", () => {
    expect(parseBRL(7.9)).toBe(790);
    expect(parseBRL(22)).toBe(2200);
  });

  it.each([["abc"], [""], ["-5"], ["7,999"], ["1.2.3"]])("rejeita %s", (input) => {
    expect(parseBRL(input)).toBeNull();
  });
});
