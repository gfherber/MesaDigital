-- CardápioZap: schema inicial (Fase 1)
-- Valores em dinheiro são sempre centavos (integer).

create type public.restaurant_status as enum ('draft', 'active');
create type public.order_type as enum ('delivery', 'pickup', 'table');
create type public.payment_method as enum ('pix', 'card', 'cash');

-- ---------------------------------------------------------------------------
-- restaurants: um por conta (owner_id único) no MVP
-- ---------------------------------------------------------------------------
create table public.restaurants (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null unique references auth.users (id) on delete cascade,
  slug             text not null unique
                   check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$'),
  name             text not null check (char_length(name) between 2 and 80),
  logo_path        text,
  primary_color    text not null default '#16a34a'
                   check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  -- Somente dígitos, com DDI 55: 55 + DDD + número (10 ou 11 dígitos)
  whatsapp         text check (whatsapp ~ '^55[0-9]{10,11}$'),
  address          text check (char_length(address) <= 200),
  pix_key          text check (char_length(pix_key) <= 120),
  timezone         text not null default 'America/Sao_Paulo',
  status           public.restaurant_status not null default 'draft',
  accepts_delivery boolean not null default true,
  accepts_pickup   boolean not null default true,
  accepts_table    boolean not null default true,
  min_order_cents  integer not null default 0 check (min_order_cents >= 0),
  order_counter    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories / items / option groups / options
-- Cada tabela filha carrega restaurant_id e usa FK composta, para que um item
-- nunca aponte para a categoria de outro restaurante.
-- ---------------------------------------------------------------------------
create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  unique (id, restaurant_id)
);
create index on public.categories (restaurant_id, position);

create table public.items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id   uuid not null,
  name          text not null check (char_length(name) between 1 and 80),
  description   text check (char_length(description) <= 400),
  price_cents   integer not null check (price_cents >= 0 and price_cents <= 10000000),
  photo_path    text,
  is_active     boolean not null default true,
  is_sold_out   boolean not null default false,
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  unique (id, restaurant_id),
  foreign key (category_id, restaurant_id)
    references public.categories (id, restaurant_id) on delete cascade
);
create index on public.items (restaurant_id, category_id, position);

create table public.item_option_groups (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  item_id       uuid not null,
  name          text not null check (char_length(name) between 1 and 60),
  -- min_select >= 1 significa obrigatório
  min_select    integer not null default 0 check (min_select >= 0),
  max_select    integer not null default 1 check (max_select >= 1 and max_select >= min_select),
  position      integer not null default 0,
  unique (id, restaurant_id),
  foreign key (item_id, restaurant_id)
    references public.items (id, restaurant_id) on delete cascade
);
create index on public.item_option_groups (item_id, position);

create table public.item_options (
  id                uuid primary key default gen_random_uuid(),
  restaurant_id     uuid not null references public.restaurants (id) on delete cascade,
  group_id          uuid not null,
  name              text not null check (char_length(name) between 1 and 60),
  price_delta_cents integer not null default 0 check (price_delta_cents >= 0 and price_delta_cents <= 1000000),
  is_sold_out       boolean not null default false,
  position          integer not null default 0,
  foreign key (group_id, restaurant_id)
    references public.item_option_groups (id, restaurant_id) on delete cascade
);
create index on public.item_options (group_id, position);

-- ---------------------------------------------------------------------------
-- business_hours: vários intervalos por dia (ex.: almoço e jantar).
-- closes_at <= opens_at significa que vira a meia-noite (18:00 -> 02:00).
-- weekday: 0 = domingo ... 6 = sábado
-- ---------------------------------------------------------------------------
create table public.business_hours (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  weekday       smallint not null check (weekday between 0 and 6),
  opens_at      time not null,
  closes_at     time not null,
  check (opens_at <> closes_at)
);
create index on public.business_hours (restaurant_id, weekday);

create table public.delivery_zones (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  neighborhood  text not null check (char_length(neighborhood) between 1 and 80),
  fee_cents     integer not null default 0 check (fee_cents >= 0 and fee_cents <= 100000),
  is_active     boolean not null default true,
  position      integer not null default 0
);
create unique index on public.delivery_zones (restaurant_id, lower(neighborhood));

-- ---------------------------------------------------------------------------
-- orders: retrato do pedido no momento da compra (para histórico e métricas).
-- Só o servidor grava (chave secret), depois de recalcular tudo pelo banco.
-- ---------------------------------------------------------------------------
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants (id) on delete cascade,
  number             integer not null default 0,
  type               public.order_type not null,
  table_number       integer check (table_number between 1 and 999),
  customer_name      text not null check (char_length(customer_name) between 1 and 80),
  customer_phone     text check (char_length(customer_phone) <= 20),
  address            text check (char_length(address) <= 200),
  neighborhood       text check (char_length(neighborhood) <= 80),
  payment_method     public.payment_method not null,
  change_for_cents   integer check (change_for_cents >= 0),
  notes              text check (char_length(notes) <= 300),
  items              jsonb not null,
  subtotal_cents     integer not null check (subtotal_cents >= 0),
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  total_cents        integer not null check (total_cents >= 0),
  created_at         timestamptz not null default now(),
  unique (restaurant_id, number)
);
create index on public.orders (restaurant_id, created_at desc);

-- Número sequencial por restaurante, atribuído de forma atômica.
create function public.assign_order_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.restaurants
     set order_counter = order_counter + 1
   where id = new.restaurant_id
  returning order_counter into new.number;
  return new;
end $$;

create trigger orders_assign_number before insert on public.orders
for each row execute function public.assign_order_number();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger restaurants_touch before update on public.restaurants
for each row execute function public.touch_updated_at();

-- O dono não pode mexer no contador de pedidos nem trocar de dono.
create function public.guard_restaurant_columns() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.owner_id := old.owner_id;
    new.order_counter := old.order_counter;
  end if;
  return new;
end $$;

create trigger restaurants_guard before update on public.restaurants
for each row execute function public.guard_restaurant_columns();
