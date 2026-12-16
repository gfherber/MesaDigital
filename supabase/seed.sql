-- Seed: "Lanchonete Exemplo" (demo pública em /lanchonete-exemplo)
-- Cria um usuário dono fictício e um cardápio completo.
-- Pode rodar mais de uma vez: apaga e recria o restaurante demo.

do $$
declare
  v_owner uuid := '00000000-0000-4000-8000-000000000001';
  v_rest  uuid := '00000000-0000-4000-8000-0000000000a1';
  c_lanches uuid; c_pizzas uuid; c_acai uuid; c_porcoes uuid; c_bebidas uuid;
  i uuid; g uuid;
  wd int;

begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                          email_confirmed_at, confirmation_token, recovery_token,
                          email_change_token_new, email_change,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_owner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'demo@cardapiozap.app', '', now(), '', '', '', '',
          '{"provider":"email","providers":["email"]}', '{}', now(), now())
  on conflict (id) do nothing;

  delete from public.restaurants where id = v_rest;

  insert into public.restaurants (id, owner_id, slug, name, primary_color, whatsapp, address,
                                  pix_key, status, min_order_cents)
  values (v_rest, v_owner, 'lanchonete-exemplo', 'Lanchonete Exemplo', '#ea580c',
          '5511999999999', 'Rua das Flores, 123 - Centro', 'pix@lanchoneteexemplo.com.br',
          'active', 1500);

  -- Aberto todos os dias das 07:00 às 03:00 (vira a meia-noite)
  for wd in 0..6 loop
    insert into public.business_hours (restaurant_id, weekday, opens_at, closes_at)
    values (v_rest, wd, '07:00', '03:00');
  end loop;

  insert into public.delivery_zones (restaurant_id, neighborhood, fee_cents, position) values
    (v_rest, 'Centro', 500, 0),
    (v_rest, 'Jardim América', 700, 1),
    (v_rest, 'Vila Nova', 800, 2),
    (v_rest, 'Bela Vista', 1000, 3);

  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Lanches', 0) returning id into c_lanches;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Pizzas', 1) returning id into c_pizzas;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Açaí', 2) returning id into c_acai;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Porções', 3) returning id into c_porcoes;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Bebidas', 4) returning id into c_bebidas;

  -- Lanches: todos com o grupo opcional "Adicionais"
  for i in
    with novos(nome, descr, preco, pos) as (values
      ('X-Burger', 'Pão, hambúrguer 120g, queijo e maionese da casa', 1800, 0),
      ('X-Salada', 'Pão, hambúrguer 120g, queijo, alface, tomate e maionese', 2200, 1),
      ('X-Bacon', 'Pão, hambúrguer 120g, queijo, bacon crocante e maionese', 2600, 2),
      ('X-Tudo', 'Pão, 2 hambúrgueres, queijo, presunto, ovo, bacon, alface e tomate', 3200, 3),
      ('Misto Quente', 'Pão de forma, presunto e queijo na chapa', 1200, 4))
    insert into public.items (restaurant_id, category_id, name, description, price_cents, position)
    select v_rest, c_lanches, nome, descr, preco, pos from novos
    returning id
  loop
    insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select)
    values (v_rest, i, 'Adicionais', 0, 4) returning id into g;
    insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, position) values
      (v_rest, g, 'Bacon', 400, 0),
      (v_rest, g, 'Ovo', 200, 1),
      (v_rest, g, 'Cheddar', 300, 2),
      (v_rest, g, 'Hambúrguer extra', 600, 3);
  end loop;

  -- Pizzas: tamanho obrigatório + borda opcional
  for i in
    with novos(nome, descr, preco, pos) as (values
      ('Pizza Calabresa', 'Molho, mussarela, calabresa e cebola', 4500, 0),
      ('Pizza Margherita', 'Molho, mussarela, tomate e manjericão', 4500, 1),
      ('Pizza Frango com Catupiry', 'Molho, mussarela, frango desfiado e catupiry', 5200, 2),
      ('Pizza Portuguesa', 'Molho, mussarela, presunto, ovo, cebola e azeitona', 5200, 3))
    insert into public.items (restaurant_id, category_id, name, description, price_cents, position)
    select v_rest, c_pizzas, nome, descr, preco, pos from novos
    returning id
  loop
    insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select, position)
    values (v_rest, i, 'Tamanho', 1, 1, 0) returning id into g;
    insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, position) values
      (v_rest, g, 'Média (6 fatias)', 0, 0),
      (v_rest, g, 'Grande (8 fatias)', 1200, 1);
    insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select, position)
    values (v_rest, i, 'Borda recheada', 0, 1, 1) returning id into g;
    insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, position) values
      (v_rest, g, 'Catupiry', 800, 0),
      (v_rest, g, 'Cheddar', 800, 1),
      (v_rest, g, 'Chocolate', 1000, 2);
  end loop;

  -- Açaí: tamanho obrigatório + até 5 complementos
  insert into public.items (restaurant_id, category_id, name, description, price_cents, position)
  values (v_rest, c_acai, 'Açaí no copo', 'Monte do seu jeito', 1400, 0) returning id into i;
  insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select, position)
  values (v_rest, i, 'Tamanho', 1, 1, 0) returning id into g;
  insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, position) values
    (v_rest, g, '300 ml', 0, 0), (v_rest, g, '500 ml', 600, 1), (v_rest, g, '700 ml', 1000, 2);
  insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select, position)
  values (v_rest, i, 'Complementos', 0, 5, 1) returning id into g;
  insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, position) values
    (v_rest, g, 'Granola', 0, 0), (v_rest, g, 'Leite em pó', 0, 1), (v_rest, g, 'Banana', 0, 2),
    (v_rest, g, 'Morango', 300, 3), (v_rest, g, 'Leite condensado', 200, 4), (v_rest, g, 'Nutella', 500, 5);

  -- Porções
  insert into public.items (restaurant_id, category_id, name, description, price_cents, position) values
    (v_rest, c_porcoes, 'Batata frita', 'Porção de 400g', 2200, 0),
    (v_rest, c_porcoes, 'Batata com cheddar e bacon', 'Porção de 400g', 3000, 1),
    (v_rest, c_porcoes, 'Calabresa acebolada', 'Acompanha pão', 2800, 2);

  -- Bebidas (a água está esgotada para mostrar o recurso)
  insert into public.items (restaurant_id, category_id, name, description, price_cents, position, is_sold_out) values
    (v_rest, c_bebidas, 'Coca-Cola lata', '350 ml', 600, 0, false),
    (v_rest, c_bebidas, 'Guaraná 2 litros', null, 1200, 1, false),
    (v_rest, c_bebidas, 'Suco natural', 'Laranja, limão ou maracujá - 500 ml', 900, 2, false),
    (v_rest, c_bebidas, 'Água mineral', '500 ml', 400, 3, true);
end $$;

-- Fotos, capa, tempo de entrega e destaques da "Lanchonete Exemplo".
-- As imagens ficam em /public/demo (ilustrações), por isso os caminhos começam com "/".
-- Pode rodar várias vezes.
update public.restaurants
   set logo_path = '/demo/logo.png', cover_path = '/demo/capa.jpg',
       delivery_minutes_min = 30, delivery_minutes_max = 45
 where slug = 'lanchonete-exemplo';

update public.items i
   set photo_path = '/demo/' || p.file || '.jpg',
       is_featured = p.featured
  from (values
    ('X-Burger', 'x-burger', false), ('X-Salada', 'x-salada', true), ('X-Bacon', 'x-bacon', true),
    ('X-Tudo', 'x-tudo', false), ('Misto Quente', 'misto-quente', false),
    ('Pizza Calabresa', 'pizza-calabresa', true), ('Pizza Margherita', 'pizza-margherita', false),
    ('Pizza Frango com Catupiry', 'pizza-frango', false), ('Pizza Portuguesa', 'pizza-portuguesa', false),
    ('Açaí no copo', 'acai', true), ('Batata frita', 'batata-frita', false),
    ('Batata com cheddar e bacon', 'batata-cheddar', true), ('Calabresa acebolada', 'calabresa', false),
    ('Coca-Cola lata', 'refri', false), ('Guaraná 2 litros', 'guarana', false),
    ('Suco natural', 'suco', false), ('Água mineral', 'agua', false)
  ) as p(name, file, featured)
 where i.name = p.name
   and i.restaurant_id = (select id from public.restaurants where slug = 'lanchonete-exemplo');
