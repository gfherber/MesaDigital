export type MenuOption = {
  id: string;
  name: string;
  price_delta_cents: number;
  is_sold_out: boolean;
};

export type MenuOptionGroup = {
  id: string;
  name: string;
  min_select: number;
  max_select: number;
  options: MenuOption[];
};

export type MenuItem = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  photo_path: string | null;
  is_sold_out: boolean;
  /** aparece na faixa de destaques do cardápio */
  is_featured?: boolean;
  groups: MenuOptionGroup[];
};

export type DeliveryZone = { id: string; neighborhood: string; fee_cents: number };

export type OrderType = "delivery" | "pickup" | "table";
export type PaymentMethod = "pix" | "card" | "cash";

/** O que o navegador manda: só IDs e quantidades. */
export type CartLineInput = {
  itemId: string;
  quantity: number;
  optionIds: string[];
  note?: string;
};

export type PricedOption = { groupName: string; name: string; priceDeltaCents: number };

export type PricedLine = {
  itemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  options: PricedOption[];
  lineTotalCents: number;
  note?: string;
};

export type PricedCart = {
  lines: PricedLine[];
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
};
