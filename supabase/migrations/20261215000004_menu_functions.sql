-- Funções do painel. SECURITY INVOKER: rodam com as permissões (e o RLS) de quem chama.

-- Salva um item com grupos e opções numa transação só.
-- Mantém os ids existentes (carrinhos abertos continuam válidos) e apaga o que saiu.
create function public.save_item(p_item_id uuid, p_restaurant_id uuid, p_item jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_item_id uuid := p_item_id;
  v_group jsonb;
  v_group_id uuid;
  v_option jsonb;
  v_keep_groups uuid[] := '{}';
  v_keep_options uuid[];
  g_pos int := 0;
  o_pos int;
begin
  if not public.is_restaurant_owner(p_restaurant_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  if v_item_id is null then
    insert into public.items (restaurant_id, category_id, name, description, price_cents, photo_path, is_active, position)
    values (p_restaurant_id, (p_item->>'category_id')::uuid, p_item->>'name', p_item->>'description',
            (p_item->>'price_cents')::int, p_item->>'photo_path', coalesce((p_item->>'is_active')::boolean, true),
            coalesce((select max(position) + 1 from public.items
                       where restaurant_id = p_restaurant_id and category_id = (p_item->>'category_id')::uuid), 0))
    returning id into v_item_id;
  else
    update public.items set
      category_id = (p_item->>'category_id')::uuid,
      name = p_item->>'name',
      description = p_item->>'description',
      price_cents = (p_item->>'price_cents')::int,
      photo_path = p_item->>'photo_path',
      is_active = coalesce((p_item->>'is_active')::boolean, true)
    where id = v_item_id and restaurant_id = p_restaurant_id;
    if not found then raise exception 'item não encontrado' using errcode = 'P0002'; end if;
  end if;

  for v_group in select * from jsonb_array_elements(coalesce(p_item->'groups', '[]'::jsonb)) loop
    v_group_id := nullif(v_group->>'id', '')::uuid;
    if v_group_id is not null then
      update public.item_option_groups
         set name = v_group->>'name', min_select = (v_group->>'min_select')::int,
             max_select = (v_group->>'max_select')::int, position = g_pos
       where id = v_group_id and item_id = v_item_id and restaurant_id = p_restaurant_id;
      if not found then v_group_id := null; end if;
    end if;
    if v_group_id is null then
      insert into public.item_option_groups (restaurant_id, item_id, name, min_select, max_select, position)
      values (p_restaurant_id, v_item_id, v_group->>'name', (v_group->>'min_select')::int,
              (v_group->>'max_select')::int, g_pos)
      returning id into v_group_id;
    end if;
    v_keep_groups := v_keep_groups || v_group_id;
    g_pos := g_pos + 1;

    v_keep_options := '{}';
    o_pos := 0;
    for v_option in select * from jsonb_array_elements(coalesce(v_group->'options', '[]'::jsonb)) loop
      declare v_opt_id uuid := nullif(v_option->>'id', '')::uuid;
      begin
        if v_opt_id is not null then
          update public.item_options
             set name = v_option->>'name', price_delta_cents = (v_option->>'price_cents')::int,
                 is_sold_out = coalesce((v_option->>'is_sold_out')::boolean, false), position = o_pos
           where id = v_opt_id and group_id = v_group_id and restaurant_id = p_restaurant_id;
          if not found then v_opt_id := null; end if;
        end if;
        if v_opt_id is null then
          insert into public.item_options (restaurant_id, group_id, name, price_delta_cents, is_sold_out, position)
          values (p_restaurant_id, v_group_id, v_option->>'name', (v_option->>'price_cents')::int,
                  coalesce((v_option->>'is_sold_out')::boolean, false), o_pos)
          returning id into v_opt_id;
        end if;
        v_keep_options := v_keep_options || v_opt_id;
        o_pos := o_pos + 1;
      end;
    end loop;
    delete from public.item_options where group_id = v_group_id and not (id = any (v_keep_options));
  end loop;

  delete from public.item_option_groups where item_id = v_item_id and not (id = any (v_keep_groups));
  return v_item_id;
end $$;

-- Reordena linhas (arrastar e soltar): a posição vira o índice no array.
create function public.reorder_rows(p_table text, p_restaurant_id uuid, p_ids uuid[])
returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_table not in ('categories', 'items', 'delivery_zones') then
    raise exception 'tabela inválida';
  end if;
  if not public.is_restaurant_owner(p_restaurant_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  execute format(
    'update public.%I t set position = x.ord - 1
       from unnest($1) with ordinality as x(id, ord)
      where t.id = x.id and t.restaurant_id = $2', p_table)
  using p_ids, p_restaurant_id;
end $$;

-- Substitui os horários de funcionamento de uma vez.
create function public.replace_business_hours(p_restaurant_id uuid, p_hours jsonb)
returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_restaurant_owner(p_restaurant_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  delete from public.business_hours where restaurant_id = p_restaurant_id;
  insert into public.business_hours (restaurant_id, weekday, opens_at, closes_at)
  select p_restaurant_id, (h->>'weekday')::smallint, (h->>'opens_at')::time, (h->>'closes_at')::time
    from jsonb_array_elements(p_hours) h;
end $$;

revoke all on function public.save_item(uuid, uuid, jsonb) from public, anon;
revoke all on function public.reorder_rows(text, uuid, uuid[]) from public, anon;
revoke all on function public.replace_business_hours(uuid, jsonb) from public, anon;
grant execute on function public.save_item(uuid, uuid, jsonb) to authenticated;
grant execute on function public.reorder_rows(text, uuid, uuid[]) to authenticated;
grant execute on function public.replace_business_hours(uuid, jsonb) to authenticated;
