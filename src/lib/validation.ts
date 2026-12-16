import { z } from "zod";
import { parseBRL } from "@/lib/money";
import { normalizeWhatsapp } from "@/lib/order/whatsapp";
import { slugError } from "@/lib/slug";

/** Preço digitado ("7,50", "R$ 7") ou número, convertido para centavos. */
export const priceField = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    const cents = parseBRL(v);
    if (cents === null || cents > 10_000_000) {
      ctx.addIssue({ code: "custom", message: "Preço inválido." });
      return z.NEVER;
    }
    return cents;
  });

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .superRefine((v, ctx) => {
    const err = slugError(v);
    if (err) ctx.addIssue({ code: "custom", message: err });
  });

export const whatsappField = z.string().transform((v, ctx) => {
  const n = normalizeWhatsapp(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "WhatsApp inválido. Use DDD + número, ex.: (11) 99999-9999." });
    return z.NEVER;
  }
  return n;
});

export const colorField = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida.");

export const restaurantCreateSchema = z.object({
  name: z.string().trim().min(2, "Digite o nome do seu negócio.").max(80),
  slug: slugField,
});

export const restaurantUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Digite o nome do seu negócio.").max(80),
    slug: slugField,
    whatsapp: whatsappField,
    address: z.string().trim().max(200).transform((v) => v || null),
    pix_key: z.string().trim().max(120).transform((v) => v || null),
    primary_color: colorField,
    logo_path: z.string().max(300).nullable(),
    cover_path: z.string().max(300).nullable(),
    delivery_minutes_min: z.int("Tempo inválido.").min(0).max(300).nullable(),
    delivery_minutes_max: z.int("Tempo inválido.").min(0).max(300).nullable(),
    accepts_delivery: z.boolean(),
    accepts_pickup: z.boolean(),
    accepts_table: z.boolean(),
    min_order_cents: priceField,
  })
  .partial()
  .refine(
    (v) => v.delivery_minutes_min == null || v.delivery_minutes_max == null || v.delivery_minutes_max >= v.delivery_minutes_min,
    { message: "O tempo máximo precisa ser maior que o mínimo.", path: ["delivery_minutes_max"] },
  );

const timeField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido.");

export const hoursSchema = z
  .array(z.object({ weekday: z.int().min(0).max(6), opens_at: timeField, closes_at: timeField }))
  .max(21)
  .superRefine((list, ctx) => {
    list.forEach((h, i) => {
      if (h.opens_at === h.closes_at)
        ctx.addIssue({ code: "custom", path: [i], message: "Abertura e fechamento não podem ser iguais." });
    });
  });

export const categorySchema = z.object({ name: z.string().trim().min(1, "Digite o nome da categoria.").max(60) });

export const optionSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Opção sem nome.").max(60),
  price: priceField,
  is_sold_out: z.boolean().default(false),
});

export const optionGroupSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, "Grupo sem nome.").max(60),
    min_select: z.int().min(0).max(20),
    max_select: z.int().min(1).max(20),
    options: z.array(optionSchema).min(1, "Cada grupo precisa de pelo menos 1 opção.").max(30),
  })
  .refine((g) => g.max_select >= g.min_select, { message: "Máximo menor que o mínimo.", path: ["max_select"] })
  .refine((g) => g.min_select <= g.options.length, { message: "Mínimo maior que o número de opções.", path: ["min_select"] });

export const itemSchema = z.object({
  category_id: z.uuid(),
  name: z.string().trim().min(1, "Digite o nome do item.").max(80),
  description: z.string().trim().max(400).transform((v) => v || null),
  price: priceField,
  photo_path: z.string().max(300).nullable(),
  is_active: z.boolean(),
  groups: z.array(optionGroupSchema).max(10),
});

export const zoneSchema = z.object({
  neighborhood: z.string().trim().min(1, "Digite o bairro.").max(80),
  fee: priceField,
});
