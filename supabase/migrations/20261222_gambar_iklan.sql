-- Gambar untuk halaman iklan awam (/program/). Baldi awam: sesiapa boleh melihat gambar,
-- hanya pentadbir boleh memuat naik, menukar atau memadam.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('iklan', 'iklan', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "iklan admin tambah" on storage.objects for insert to authenticated
  with check (bucket_id = 'iklan' and (select private.is_admin()));
create policy "iklan admin kemas kini" on storage.objects for update to authenticated
  using (bucket_id = 'iklan' and (select private.is_admin())) with check (bucket_id = 'iklan' and (select private.is_admin()));
create policy "iklan admin padam" on storage.objects for delete to authenticated
  using (bucket_id = 'iklan' and (select private.is_admin()));
