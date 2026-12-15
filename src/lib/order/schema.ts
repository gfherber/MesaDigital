import { z } from "zod";
import { LIMITS } from "@/lib/config";

const text = (max: number) => z.string().trim().max(max);

export const checkoutSchema = z
  .object({
    slug: z.string().min(3).max(40),
    lines: z
      .array(
        z.object({
          itemId: z.uuid(),
          quantity: z.int().min(1).max(LIMITS.maxQuantityPerItem),
          optionIds: z.array(z.uuid()).max(30),
          note: text(140).optional(),
        }),
      )
      .min(1, "Seu carrinho está vazio.")
      .max(LIMITS.maxItemsPerOrder),
    type: z.enum(["delivery", "pickup", "table"]),
    tableNumber: z.int().min(1).max(999).nullish(),
    customerName: text(80).min(2, "Informe seu nome."),
    customerPhone: text(20).optional(),
    address: text(200).optional(),
    neighborhoodId: z.uuid().nullish(),
    paymentMethod: z.enum(["pix", "card", "cash"]),
    changeForCents: z.int().min(0).max(10_000_000).nullish(),
    notes: text(300).optional(),
    /** Campo invisível: se vier preenchido, é robô. */
    website: z.string().max(0).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "delivery") {
      if (!v.address || v.address.length < 5)
        ctx.addIssue({ code: "custom", path: ["address"], message: "Informe o endereço de entrega." });
      if (!v.neighborhoodId)
        ctx.addIssue({ code: "custom", path: ["neighborhoodId"], message: "Escolha o seu bairro." });
    }
    if (v.type === "table" && !v.tableNumber)
      ctx.addIssue({ code: "custom", path: ["tableNumber"], message: "Informe o número da mesa." });
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
