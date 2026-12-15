"use server";

import { checkoutSchema, type CheckoutInput } from "@/lib/order/schema";
import { OrderError, priceCart } from "@/lib/order/total";
import { buildOrderMessage, buildWhatsAppUrl } from "@/lib/order/whatsapp";
import { getOpenStatus } from "@/lib/hours";
import { formatBRL } from "@/lib/money";
import { loadMenu } from "@/lib/menu";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";

export type PlaceOrderResult =
  | { ok: true; orderNumber: number; whatsappUrl: string }
  | { ok: false; error: string };

export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Confira os dados do pedido." };
  }
  const v = parsed.data;
  if (v.website) return { ok: false, error: "Não foi possível enviar o pedido." };

  try {
    // Cardápio fresco (sem cache): preços e "esgotado" atualizados.
    const menu = await loadMenu(createPublicClient(), v.slug);
    if (!menu) return { ok: false, error: "Este cardápio não está disponível." };
    const r = menu.restaurant;
    if (!r.whatsapp) return { ok: false, error: "O restaurante ainda não cadastrou o WhatsApp." };

    const status = getOpenStatus(menu.hours, new Date(), r.timezone);
    if (!status.open) {
      const when = status.next ? ` Abrimos ${status.next.label}.` : "";
      return { ok: false, error: `Estamos fechados agora.${when}` };
    }

    const allowed = { delivery: r.accepts_delivery, pickup: r.accepts_pickup, table: r.accepts_table };
    if (!allowed[v.type]) return { ok: false, error: "Esse tipo de pedido não está disponível." };
    if (v.type === "delivery" && menu.zones.length === 0) {
      return { ok: false, error: "Este restaurante ainda não cadastrou bairros de entrega." };
    }

    const cart = priceCart({
      items: menu.items,
      lines: v.lines,
      type: v.type,
      zones: menu.zones,
      neighborhoodId: v.neighborhoodId,
    });
    if (cart.subtotalCents < r.min_order_cents) {
      return { ok: false, error: `O pedido mínimo é ${formatBRL(r.min_order_cents)}.` };
    }
    if (v.paymentMethod === "cash" && v.changeForCents && v.changeForCents < cart.totalCents) {
      return { ok: false, error: "O valor para troco é menor que o total do pedido." };
    }

    const neighborhood =
      v.type === "delivery" ? menu.zones.find((z) => z.id === v.neighborhoodId)?.neighborhood ?? null : null;

    const { data: order, error } = await createAdminClient()
      .from("orders")
      .insert({
        restaurant_id: r.id,
        type: v.type,
        table_number: v.type === "table" ? v.tableNumber : null,
        customer_name: v.customerName,
        customer_phone: v.customerPhone || null,
        address: v.type === "delivery" ? v.address : null,
        neighborhood,
        payment_method: v.paymentMethod,
        change_for_cents: v.paymentMethod === "cash" ? v.changeForCents ?? null : null,
        notes: v.notes || null,
        items: cart.lines,
        subtotal_cents: cart.subtotalCents,
        delivery_fee_cents: cart.deliveryFeeCents,
        total_cents: cart.totalCents,
      })
      .select("number")
      .single();
    if (error || !order) throw error ?? new Error("insert sem retorno");

    const text = buildOrderMessage({
      restaurantName: r.name,
      orderNumber: order.number,
      cart,
      type: v.type,
      tableNumber: v.tableNumber,
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      address: v.address,
      neighborhood,
      paymentMethod: v.paymentMethod,
      changeForCents: v.changeForCents,
      pixKey: r.pix_key,
      notes: v.notes,
    });
    return { ok: true, orderNumber: order.number, whatsappUrl: buildWhatsAppUrl(r.whatsapp, text) };
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.message };
    console.error("placeOrder", e);
    return { ok: false, error: "Não conseguimos enviar seu pedido agora. Tente de novo em instantes." };
  }
}
