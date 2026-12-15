import { describe, expect, it } from "vitest";
import { OrderError, priceCart } from "@/lib/order/total";
import { menu, zones } from "./fixtures";

const base = { items: menu, zones };

describe("priceCart", () => {
  it("soma itens, adicionais e quantidade", () => {
    const r = priceCart({
      ...base, type: "pickup",
      lines: [
        { itemId: "x-salada", quantity: 2, optionIds: ["bacon", "ovo"] }, // (22+4+2)*2 = 56
        { itemId: "pizza", quantity: 1, optionIds: ["grande", "catupiry"] }, // 45+12+8 = 65
      ],
    });
    expect(r.lines[0].unitPriceCents).toBe(2800);
    expect(r.lines[0].lineTotalCents).toBe(5600);
    expect(r.lines[1].lineTotalCents).toBe(6500);
    expect(r.subtotalCents).toBe(12100);
    expect(r.deliveryFeeCents).toBe(0);
    expect(r.totalCents).toBe(12100);
  });

  it("soma a taxa do bairro na entrega", () => {
    const r = priceCart({ ...base, type: "delivery", neighborhoodId: "jardim",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: [] }] });
    expect(r.deliveryFeeCents).toBe(700);
    expect(r.totalCents).toBe(2900);
  });

  it("mesa e retirada não cobram taxa mesmo com bairro informado", () => {
    const r = priceCart({ ...base, type: "table", neighborhoodId: "jardim",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: [] }] });
    expect(r.totalCents).toBe(2200);
  });

  it("entrega sem bairro válido dá erro", () => {
    expect(() => priceCart({ ...base, type: "delivery", neighborhoodId: "inexistente",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: [] }] })).toThrow(/bairro/);
  });

  it("exige adicional obrigatório", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "pizza", quantity: 1, optionIds: [] }] })).toThrow(/tamanho/i);
  });

  it("respeita o máximo do grupo", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "pizza", quantity: 1, optionIds: ["media", "grande"] }] })).toThrow(/no máximo 1/);
  });

  it("rejeita opção de outro item (tentativa de manipular o preço)", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: ["grande"] }] })).toThrow(OrderError);
  });

  it("rejeita opção repetida", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: ["bacon", "bacon"] }] })).toThrow(/repetida/);
  });

  it("rejeita item ou opção esgotados", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "agua", quantity: 1, optionIds: [] }] })).toThrow(/esgotou/);
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: ["cheddar"] }] })).toThrow(/esgotou/);
  });

  it("rejeita item que não existe e quantidades inválidas", () => {
    expect(() => priceCart({ ...base, type: "pickup",
      lines: [{ itemId: "fantasma", quantity: 1, optionIds: [] }] })).toThrow(/não está mais disponível/);
    for (const quantity of [0, -1, 1.5, 100]) {
      expect(() => priceCart({ ...base, type: "pickup",
        lines: [{ itemId: "x-salada", quantity, optionIds: [] }] })).toThrow(/Quantidade/);
    }
  });

  it("carrinho vazio", () => {
    expect(() => priceCart({ ...base, type: "pickup", lines: [] })).toThrow(/vazio/);
  });
});
