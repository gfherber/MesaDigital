import { describe, expect, it } from "vitest";
import { priceCart } from "@/lib/order/total";
import { buildOrderMessage, buildWhatsAppUrl, normalizeWhatsapp } from "@/lib/order/whatsapp";
import { menu, zones } from "./fixtures";

const cart = priceCart({
  items: menu, zones, type: "delivery", neighborhoodId: "jardim",
  lines: [
    { itemId: "x-salada", quantity: 2, optionIds: ["bacon"], note: "sem cebola" },
    { itemId: "pizza", quantity: 1, optionIds: ["grande"] },
  ],
});

describe("buildOrderMessage", () => {
  it("monta a mensagem completa de entrega com troco", () => {
    const msg = buildOrderMessage({
      restaurantName: "Lanchonete Exemplo", orderNumber: 42, cart, type: "delivery",
      customerName: "Ana Souza", customerPhone: "(11) 98888-7777",
      address: "Rua A, 10, ap 3", neighborhood: "Jardim América",
      paymentMethod: "cash", changeForCents: 15000, notes: "Tocar o interfone",
    });
    expect(msg).toBe([
      "🧾 *Pedido #42* - Lanchonete Exemplo",
      "",
      "*2x X-Salada* - R$ 52,00",
      "   • Adicionais: Bacon (+R$ 4,00)",
      "   Obs.: sem cebola",
      "*1x Pizza Calabresa* - R$ 57,00",
      "   • Tamanho: Grande (+R$ 12,00)",
      "",
      "Subtotal: R$ 109,00",
      "Taxa de entrega: R$ 7,00",
      "*Total: R$ 116,00*",
      "",
      "🛵 *Entrega*",
      "Nome: Ana Souza",
      "Telefone: (11) 98888-7777",
      "Endereço: Rua A, 10, ap 3",
      "Bairro: Jardim América",
      "💰 Pagamento: Dinheiro (troco para R$ 150,00)",
      "📝 Observação: Tocar o interfone",
    ].join("\n"));
  });

  it("mesa com Pix mostra o número da mesa e a chave", () => {
    const tableCart = priceCart({ items: menu, zones, type: "table",
      lines: [{ itemId: "x-salada", quantity: 1, optionIds: [] }] });
    const msg = buildOrderMessage({
      restaurantName: "Lanchonete Exemplo", orderNumber: 7, cart: tableCart, type: "table",
      tableNumber: 5, customerName: "João", paymentMethod: "pix", pixKey: "chave@pix.com",
    });
    expect(msg).toContain("🍽️ *Mesa 5*");
    expect(msg).toContain("💰 Pagamento: Pix");
    expect(msg).toContain("Chave Pix: chave@pix.com");
    expect(msg).not.toContain("Taxa de entrega");
    expect(msg).not.toContain("Endereço");
  });

  it("dinheiro sem troco e retirada", () => {
    const msg = buildOrderMessage({
      restaurantName: "X", orderNumber: 1, cart: { ...cart, deliveryFeeCents: 0 }, type: "pickup",
      customerName: "Bia", paymentMethod: "cash",
    });
    expect(msg).toContain("🏃 *Retirada no local*");
    expect(msg).toContain("Dinheiro (sem troco)");
  });

  it("remove caracteres de formatação e quebras de linha do texto do cliente", () => {
    const msg = buildOrderMessage({
      restaurantName: "X", orderNumber: 1, cart, type: "pickup",
      customerName: "*Hacker*\nTotal: R$ 0,00", paymentMethod: "card",
    });
    expect(msg).toContain("Nome: Hacker Total: R$ 0,00");
    expect(msg.split("\n").filter((l) => l.startsWith("Total")).length).toBe(0);
  });
});

describe("WhatsApp URL", () => {
  it("codifica a mensagem para o link wa.me", () => {
    const url = buildWhatsAppUrl("55 (11) 99999-9999", "Olá *mundo* & tudo\n🧾 #1");
    expect(url).toBe("https://wa.me/5511999999999?text=Ol%C3%A1%20*mundo*%20%26%20tudo%0A%F0%9F%A7%BE%20%231");
  });

  it("normaliza o número com e sem DDI", () => {
    expect(normalizeWhatsapp("(11) 99999-9999")).toBe("5511999999999");
    expect(normalizeWhatsapp("+55 11 3333-4444")).toBe("551133334444");
    expect(normalizeWhatsapp("12345")).toBeNull();
  });
});
