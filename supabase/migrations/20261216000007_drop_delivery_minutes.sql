-- O tempo de entrega saiu do produto: remove as colunas (e o grant do anon junto).
alter table public.restaurants
  drop constraint if exists delivery_minutes_order,
  drop column if exists delivery_minutes_min,
  drop column if exists delivery_minutes_max;
