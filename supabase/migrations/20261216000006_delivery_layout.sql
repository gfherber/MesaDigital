-- Cardápio no estilo app de delivery: foto de capa, tempo de entrega e itens em destaque.

alter table public.restaurants
  add column cover_path text check (char_length(cover_path) <= 300),
  add column delivery_minutes_min smallint check (delivery_minutes_min between 0 and 300),
  add column delivery_minutes_max smallint check (delivery_minutes_max between 0 and 300),
  add constraint delivery_minutes_order check (
    delivery_minutes_min is null or delivery_minutes_max is null or delivery_minutes_max >= delivery_minutes_min
  );

alter table public.items
  add column is_featured boolean not null default false;

-- a página pública lê as colunas novas (o anon só enxerga colunas liberadas uma a uma)
grant select (cover_path, delivery_minutes_min, delivery_minutes_max) on public.restaurants to anon;
