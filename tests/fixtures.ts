import type { DeliveryZone, MenuItem } from "@/lib/order/types";

export const xSalada: MenuItem = {
  id: "x-salada", category_id: "lanches", name: "X-Salada", description: null,
  price_cents: 2200, photo_path: null, is_sold_out: false,
  groups: [{
    id: "g-adic", name: "Adicionais", min_select: 0, max_select: 2,
    options: [
      { id: "bacon", name: "Bacon", price_delta_cents: 400, is_sold_out: false },
      { id: "ovo", name: "Ovo", price_delta_cents: 200, is_sold_out: false },
      { id: "cheddar", name: "Cheddar", price_delta_cents: 300, is_sold_out: true },
    ],
  }],
};

export const pizza: MenuItem = {
  id: "pizza", category_id: "pizzas", name: "Pizza Calabresa", description: null,
  price_cents: 4500, photo_path: null, is_sold_out: false,
  groups: [
    { id: "g-tam", name: "Tamanho", min_select: 1, max_select: 1, options: [
      { id: "media", name: "Média", price_delta_cents: 0, is_sold_out: false },
      { id: "grande", name: "Grande", price_delta_cents: 1200, is_sold_out: false },
    ] },
    { id: "g-borda", name: "Borda", min_select: 0, max_select: 1, options: [
      { id: "catupiry", name: "Catupiry", price_delta_cents: 800, is_sold_out: false },
    ] },
  ],
};

export const agua: MenuItem = {
  id: "agua", category_id: "bebidas", name: "Água", description: null,
  price_cents: 400, photo_path: null, is_sold_out: true, groups: [],
};

export const zones: DeliveryZone[] = [
  { id: "centro", neighborhood: "Centro", fee_cents: 500 },
  { id: "jardim", neighborhood: "Jardim América", fee_cents: 700 },
];

export const menu = [xSalada, pizza, agua];
