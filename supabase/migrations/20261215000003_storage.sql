-- Bucket público para logos e fotos dos itens.
-- Caminho: {restaurant_id}/logo-xxx.webp e {restaurant_id}/items/xxx.webp
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "dono envia para a pasta do seu restaurante" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.is_restaurant_owner(((storage.foldername(name))[1])::uuid)
  );

create policy "dono atualiza na pasta do seu restaurante" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_restaurant_owner(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'media' and public.is_restaurant_owner(((storage.foldername(name))[1])::uuid));

create policy "dono apaga na pasta do seu restaurante" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.is_restaurant_owner(((storage.foldername(name))[1])::uuid));

-- Leitura: o bucket é público (URL direta); listar arquivos fica restrito ao dono.
create policy "dono lista a pasta do seu restaurante" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and public.is_restaurant_owner(((storage.foldername(name))[1])::uuid));
