-- Teste de RLS. Roda depois do shim, das migrations e do seed.
-- Cada bloco levanta exceção se a regra falhar.
\set ON_ERROR_STOP 1

-- Segundo dono, com um restaurante em rascunho
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000002', 'b@teste.com');
insert into public.restaurants (id, owner_id, slug, name)
values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000002', 'rascunho-b', 'Restaurante B');
insert into public.categories (restaurant_id, name)
values ('00000000-0000-4000-8000-0000000000b2', 'Cat B');

-- ===== anon =====
set role anon;
do $$ begin
  if (select count(*) from public.restaurants) <> 1 then
    raise exception 'anon deveria ver só o restaurante ativo';
  end if;
  if exists (select 1 from public.categories where restaurant_id = '00000000-0000-4000-8000-0000000000b2') then
    raise exception 'anon viu categoria de restaurante em rascunho';
  end if;
  if (select count(*) from public.items) <> 17 then
    raise exception 'anon deveria ver os 17 itens ativos da demo';
  end if;
end $$;
do $$ begin
  perform owner_id from public.restaurants;
  raise exception 'anon leu owner_id';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  insert into public.orders (restaurant_id, type, customer_name, payment_method, items, subtotal_cents, total_cents)
  values ('00000000-0000-4000-8000-0000000000a1', 'pickup', 'Hacker', 'pix', '[]', 0, 0);
  raise exception 'anon conseguiu inserir pedido';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  update public.items set price_cents = 1;
  raise exception 'anon conseguiu editar item';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ===== dono B (authenticated) =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
do $$ begin
  if (select count(*) from public.restaurants) <> 1 then raise exception 'B deveria ver só o próprio restaurante'; end if;
  if exists (select 1 from public.items) then raise exception 'B viu itens da demo'; end if;
  if exists (select 1 from public.orders) then raise exception 'B viu pedidos de outro'; end if;
end $$;
-- B tenta editar item da demo: não afeta nenhuma linha
update public.items set price_cents = 1 where restaurant_id = '00000000-0000-4000-8000-0000000000a1';
-- B tenta criar item no restaurante da demo
do $$ begin
  insert into public.items (restaurant_id, category_id, name, price_cents)
  select '00000000-0000-4000-8000-0000000000a1', id, 'invasor', 1 from public.categories limit 1;
  if found then raise exception 'B criou item na demo'; end if;
exception when insufficient_privilege then null;
end $$;
-- B tenta pôr item no próprio restaurante apontando para categoria da demo (FK composta barra)
do $$ begin
  insert into public.items (restaurant_id, category_id, name, price_cents)
  values ('00000000-0000-4000-8000-0000000000b2', (select id from public.categories limit 1), 'x', 1);
  -- a categoria visível para B é a dele mesmo, então isso deve funcionar:
end $$;
-- B tenta mexer no contador e no dono
update public.restaurants set order_counter = 999, owner_id = '00000000-0000-4000-8000-000000000001';
-- B tenta fazer upload na pasta da demo
do $$ begin
  insert into storage.objects (bucket_id, name) values ('media', '00000000-0000-4000-8000-0000000000a1/logo.webp');
  raise exception 'B enviou arquivo para a pasta da demo';
exception when insufficient_privilege then null;
end $$;
insert into storage.objects (bucket_id, name) values ('media', '00000000-0000-4000-8000-0000000000b2/logo.webp');
reset role;

do $$ begin
  if exists (select 1 from public.items where price_cents = 1 and restaurant_id = '00000000-0000-4000-8000-0000000000a1') then
    raise exception 'preço da demo foi alterado por B';
  end if;
  if (select order_counter from public.restaurants where id = '00000000-0000-4000-8000-0000000000b2') <> 0
     or (select owner_id from public.restaurants where id = '00000000-0000-4000-8000-0000000000b2') <> '00000000-0000-4000-8000-000000000002' then
    raise exception 'B alterou contador ou dono';
  end if;
end $$;

-- FK composta: item de B apontando para categoria da demo deve falhar
do $$ begin
  insert into public.items (restaurant_id, category_id, name, price_cents)
  values ('00000000-0000-4000-8000-0000000000b2',
          (select id from public.categories where restaurant_id = '00000000-0000-4000-8000-0000000000a1' limit 1), 'x', 1);
  raise exception 'FK composta não barrou categoria de outro restaurante';
exception when foreign_key_violation then null;
end $$;

-- Número do pedido sequencial (service_role)
set role service_role;
insert into public.orders (restaurant_id, type, customer_name, payment_method, items, subtotal_cents, total_cents)
values ('00000000-0000-4000-8000-0000000000a1', 'pickup', 'Ana', 'pix', '[]', 100, 100),
       ('00000000-0000-4000-8000-0000000000a1', 'pickup', 'Bia', 'pix', '[]', 100, 100);
reset role;
do $$ begin
  if (select array_agg(number order by number) from public.orders) <> array[1,2] then
    raise exception 'numeração de pedidos errada';
  end if;
end $$;

-- Dono da demo enxerga os pedidos dele
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
do $$ begin
  if (select count(*) from public.orders) <> 2 then raise exception 'dono não viu os próprios pedidos'; end if;
end $$;
reset role;

\echo 'RLS: todos os testes passaram'
