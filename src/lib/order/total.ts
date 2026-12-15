import { LIMITS } from "@/lib/config";
import type { CartLineInput, DeliveryZone, MenuItem, OrderType, PricedCart, PricedLine } from "./types";

export class OrderError extends Error {}

/**
 * Valida e precifica uma linha do carrinho a partir do cardápio.
 * O preço vem SEMPRE do cardápio, nunca do navegador.
 */
export function priceLine(item: MenuItem | undefined, line: CartLineInput): PricedLine {
  if (!item) throw new OrderError("Um item do carrinho não está mais disponível. Atualize a página.");
  if (item.is_sold_out) throw new OrderError(`"${item.name}" esgotou. Remova do carrinho para continuar.`);
  if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > LIMITS.maxQuantityPerItem) {
    throw new OrderError(`Quantidade inválida para "${item.name}".`);
  }
  const chosen = new Set(line.optionIds);
  if (chosen.size !== line.optionIds.length) throw new OrderError(`Opção repetida em "${item.name}".`);

  const options: PricedLine["options"] = [];
  let used = 0;
  for (const group of item.groups) {
    const picked = group.options.filter((o) => chosen.has(o.id));
    used += picked.length;
    if (picked.length < group.min_select) {
      throw new OrderError(
        group.min_select === 1
          ? `Escolha ${group.name.toLowerCase()} para "${item.name}".`
          : `Escolha pelo menos ${group.min_select} em ${group.name} para "${item.name}".`,
      );
    }
    if (picked.length > group.max_select) {
      throw new OrderError(`Escolha no máximo ${group.max_select} em ${group.name} para "${item.name}".`);
    }
    for (const o of picked) {
      if (o.is_sold_out) throw new OrderError(`"${o.name}" esgotou.`);
      options.push({ groupName: group.name, name: o.name, priceDeltaCents: o.price_delta_cents });
    }
  }
  if (used !== chosen.size) throw new OrderError(`Opção inválida em "${item.name}".`);

  const unitPriceCents = item.price_cents + options.reduce((s, o) => s + o.priceDeltaCents, 0);
  const note = line.note?.trim().slice(0, 140) || undefined;
  return {
    itemId: item.id,
    name: item.name,
    quantity: line.quantity,
    unitPriceCents,
    options,
    lineTotalCents: unitPriceCents * line.quantity,
    note,
  };
}

export function priceCart(params: {
  items: MenuItem[];
  lines: CartLineInput[];
  type: OrderType;
  zones: DeliveryZone[];
  neighborhoodId?: string | null;
}): PricedCart {
  const { items, lines, type, zones, neighborhoodId } = params;
  if (lines.length === 0) throw new OrderError("Seu carrinho está vazio.");
  if (lines.length > LIMITS.maxItemsPerOrder) throw new OrderError("Carrinho grande demais.");

  const byId = new Map(items.map((i) => [i.id, i]));
  const priced = lines.map((l) => priceLine(byId.get(l.itemId), l));
  const subtotalCents = priced.reduce((s, l) => s + l.lineTotalCents, 0);

  let deliveryFeeCents = 0;
  if (type === "delivery") {
    const zone = zones.find((z) => z.id === neighborhoodId);
    if (!zone) throw new OrderError("Escolha o seu bairro para calcular a entrega.");
    deliveryFeeCents = zone.fee_cents;
  }
  return { lines: priced, subtotalCents, deliveryFeeCents, totalCents: subtotalCents + deliveryFeeCents };
}
