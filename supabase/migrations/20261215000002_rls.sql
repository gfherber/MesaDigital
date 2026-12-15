-- RLS em TODAS as tabelas.
-- Regras:
--   * dono (authenticated): lê e edita só os dados do próprio restaurante
--   * público (anon): só lê cardápios com status = 'active'
--   * orders: o público não lê nem grava; o servidor grava com a chave secret

-- Funções auxiliares. security definer para não cair em recursão de RLS.
create function public.is_restaurant_owner(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
     where r.id = rid and r.owner_id = (select auth.uid())
  );
$$;

create function public.is_restaurant_public(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
     where r.id = rid and r.status = 'active'
  );
$$;

revoke all on function public.is_restaurant_owner(uuid) from public;
revoke all on function public.is_restaurant_public(uuid) from public;
grant execute on function public.is_restaurant_owner(uuid) to anon, authenticated, service_role;
grant execute on function public.is_restaurant_public(uuid) to anon, authenticated, service_role;

alter table public.restaurants        enable row level security;
alter table public.categories         enable row level security;
alter table public.items              enable row level security;
alter table public.item_option_groups enable row level security;
alter table public.item_options       enable row level security;
alter table public.business_hours     enable row level security;
alter table public.delivery_zones     enable row level security;
alter table public.orders             enable row level security;

-- Privilégios explícitos (não dependemos dos defaults do projeto).
revoke all on all tables in schema public from anon, authenticated;

-- anon: só as colunas públicas do restaurante (sem owner_id, contador etc.)
grant select (id, slug, name, logo_path, primary_color, whatsapp, address, pix_key,
              timezone, status, accepts_delivery, accepts_pickup, accepts_table,
              min_order_cents)
  on public.restaurants to anon;
grant select on public.categories, public.items, public.item_option_groups,
                public.item_options, public.business_hours, public.delivery_zones
  to anon;

grant select, insert, update, delete on
  public.restaurants, public.categories, public.items, public.item_option_groups,
  public.item_options, public.business_hours, public.delivery_zones
  to authenticated;
grant select on public.orders to authenticated;

grant all on all tables in schema public to service_role;

-- restaurants ---------------------------------------------------------------
create policy "público lê restaurantes ativos" on public.restaurants
  for select to anon using (status = 'active');

create policy "dono lê o seu" on public.restaurants
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "dono cria o seu" on public.restaurants
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "dono edita o seu" on public.restaurants
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "dono apaga o seu" on public.restaurants
  for delete to authenticated using (owner_id = (select auth.uid()));

-- tabelas do cardápio: mesmo padrão para todas -----------------------------
do $$
declare t text;
begin
  foreach t in array array['categories','item_option_groups','item_options',
                           'business_hours','delivery_zones'] loop
    execute format(
      'create policy "público lê de restaurante ativo" on public.%I
         for select to anon using (public.is_restaurant_public(restaurant_id))', t);
    execute format(
      'create policy "dono gerencia" on public.%I
         for all to authenticated
         using (public.is_restaurant_owner(restaurant_id))
         with check (public.is_restaurant_owner(restaurant_id))', t);
  end loop;
end $$;

-- itens: o público não vê itens desativados (esgotado continua visível)
create policy "público lê itens ativos" on public.items
  for select to anon using (is_active and public.is_restaurant_public(restaurant_id));
create policy "dono gerencia" on public.items
  for all to authenticated
  using (public.is_restaurant_owner(restaurant_id))
  with check (public.is_restaurant_owner(restaurant_id));

-- orders: dono só lê -------------------------------------------------------
create policy "dono lê pedidos" on public.orders
  for select to authenticated using (public.is_restaurant_owner(restaurant_id));
