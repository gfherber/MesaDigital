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

-- ===== funções do painel =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
-- B tenta salvar item no restaurante da demo
do $$ begin
  perform public.save_item(null, '00000000-0000-4000-8000-0000000000a1',
    '{"category_id":"00000000-0000-4000-8000-000000000000","name":"x","price_cents":1}');
  raise exception 'B salvou item na demo';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform public.reorder_rows('categories', '00000000-0000-4000-8000-0000000000a1', '{}');
  raise exception 'B reordenou a demo';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform public.reorder_rows('orders', '00000000-0000-4000-8000-0000000000b2', '{}');
  raise exception 'reorder aceitou tabela fora da lista';
exception when raise_exception then
  if sqlerrm <> 'tabela inválida' then raise; end if;
end $$;
-- B cria item com grupos, edita mantendo ids e remove um grupo
do $$
declare v_item uuid; v_cat uuid; v_g1 uuid; v_o1 uuid;
begin
  select id into v_cat from public.categories where restaurant_id = '00000000-0000-4000-8000-0000000000b2' limit 1;
  v_item := public.save_item(null, '00000000-0000-4000-8000-0000000000b2', jsonb_build_object(
    'category_id', v_cat, 'name', 'Pizza', 'price_cents', 4500, 'groups', jsonb_build_array(
      jsonb_build_object('name','Tamanho','min_select',1,'max_select',1,'options', jsonb_build_array(
        jsonb_build_object('name','Média','price_cents',0), jsonb_build_object('name','Grande','price_cents',1200))),
      jsonb_build_object('name','Borda','min_select',0,'max_select',1,'options', jsonb_build_array(
        jsonb_build_object('name','Catupiry','price_cents',800))))));
  select id into v_g1 from public.item_option_groups where item_id = v_item and name = 'Tamanho';
  select id into v_o1 from public.item_options where group_id = v_g1 and name = 'Grande';
  perform public.save_item(v_item, '00000000-0000-4000-8000-0000000000b2', jsonb_build_object(
    'category_id', v_cat, 'name', 'Pizza G', 'price_cents', 5000, 'groups', jsonb_build_array(
      jsonb_build_object('id', v_g1, 'name','Tamanho','min_select',1,'max_select',1,'options', jsonb_build_array(
        jsonb_build_object('id', v_o1, 'name','Grande','price_cents',1500))))));
  if (select count(*) from public.item_option_groups where item_id = v_item) <> 1 then raise exception 'grupo removido não foi apagado'; end if;
  if (select count(*) from public.item_options where group_id = v_g1) <> 1 then raise exception 'opção removida não foi apagada'; end if;
  if (select price_delta_cents from public.item_options where id = v_o1) <> 1500 then raise exception 'opção não manteve o id'; end if;
end $$;
reset role;
\echo 'Funções do painel: testes passaram'
