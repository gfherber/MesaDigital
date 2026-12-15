import { formatBRL } from "@/lib/money";
import type { OrderType, PaymentMethod, PricedCart } from "./types";

export type OrderMessageInput = {
  restaurantName: string;
  orderNumber: number;
  cart: PricedCart;
  type: OrderType;
  tableNumber?: number | null;
  customerName: string;
  customerPhone?: string | null;
  address?: string | null;
  neighborhood?: string | null;
  paymentMethod: PaymentMethod;
  changeForCents?: number | null;
  pixKey?: string | null;
  notes?: string | null;
};

const TYPE_LABEL: Record<OrderType, string> = {
  delivery: "🛵 *Entrega*",
  pickup: "🏃 *Retirada no local*",
  table: "🍽️ *Consumo no local*",
};

const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: "Pix",
  card: "Cartão na entrega",
  cash: "Dinheiro",
};

/** Remove caracteres que quebram a formatação do WhatsApp e quebras de linha. */
function clean(s: string): string {
  return s.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();
}

export function buildOrderMessage(o: OrderMessageInput): string {
  const out: string[] = [];
  out.push(`🧾 *Pedido #${o.orderNumber}* - ${clean(o.restaurantName)}`);
  out.push("");

  for (const line of o.cart.lines) {
    out.push(`*${line.quantity}x ${clean(line.name)}* - ${formatBRL(line.lineTotalCents)}`);
    for (const opt of line.options) {
      const price = opt.priceDeltaCents > 0 ? ` (+${formatBRL(opt.priceDeltaCents)})` : "";
      out.push(`   • ${clean(opt.groupName)}: ${clean(opt.name)}${price}`);
    }
    if (line.note) out.push(`   Obs.: ${clean(line.note)}`);
  }

  out.push("");
  out.push(`Subtotal: ${formatBRL(o.cart.subtotalCents)}`);
  if (o.type === "delivery") out.push(`Taxa de entrega: ${formatBRL(o.cart.deliveryFeeCents)}`);
  out.push(`*Total: ${formatBRL(o.cart.totalCents)}*`);
  out.push("");

  out.push(o.type === "table" && o.tableNumber ? `🍽️ *Mesa ${o.tableNumber}*` : TYPE_LABEL[o.type]);
  out.push(`Nome: ${clean(o.customerName)}`);
  if (o.customerPhone) out.push(`Telefone: ${clean(o.customerPhone)}`);
  if (o.type === "delivery") {
    if (o.address) out.push(`Endereço: ${clean(o.address)}`);
    if (o.neighborhood) out.push(`Bairro: ${clean(o.neighborhood)}`);
  }

  let payment = PAYMENT_LABEL[o.paymentMethod];
  if (o.paymentMethod === "cash") {
    payment += o.changeForCents ? ` (troco para ${formatBRL(o.changeForCents)})` : " (sem troco)";
  }
  out.push(`💰 Pagamento: ${payment}`);
  if (o.paymentMethod === "pix" && o.pixKey) out.push(`Chave Pix: ${clean(o.pixKey)}`);
  if (o.notes) out.push(`📝 Observação: ${clean(o.notes)}`);

  return out.join("\n");
}

/** Só dígitos; acrescenta o 55 se vier só com DDD + número. */
export function normalizeWhatsapp(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const full = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^55\d{10,11}$/.test(full) ? full : null;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
