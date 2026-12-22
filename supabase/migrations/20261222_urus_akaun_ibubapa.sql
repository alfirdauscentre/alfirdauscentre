-- Pentadbir boleh mengubah nama/telefon dan memadam akaun ibu bapa (peranan 'penjaga' sahaja).
-- Memadam akaun membuang log masuk dan pautan kepada anak; rekod anak (kehadiran, bacaan, yuran) kekal.

create or replace function public.admin_update_parent(target uuid, new_name text, new_phone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'permission denied: hanya pentadbir';
  end if;
  if not exists (select 1 from public.profiles where id = target and role = 'penjaga') then
    raise exception 'akaun ibu bapa tidak ditemui';
  end if;
  if coalesce(trim(new_name), '') = '' then
    raise exception 'nama tidak boleh kosong';
  end if;
  update public.profiles
     set full_name = left(trim(new_name), 120),
         phone = nullif(left(trim(coalesce(new_phone, '')), 30), '')
   where id = target;
end
$$;

create or replace function public.admin_delete_parent(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'permission denied: hanya pentadbir';
  end if;
  if target = (select auth.uid()) then
    raise exception 'tidak boleh memadam akaun sendiri';
  end if;
  if not exists (select 1 from public.profiles where id = target and role = 'penjaga') then
    raise exception 'hanya akaun ibu bapa boleh dipadam di sini';
  end if;
  delete from auth.users where id = target;  -- profil dan pautan anak terpadam secara berlata
end
$$;

revoke all on function public.admin_update_parent(uuid, text, text) from public, anon;
revoke all on function public.admin_delete_parent(uuid) from public, anon;
grant execute on function public.admin_update_parent(uuid, text, text) to authenticated;
grant execute on function public.admin_delete_parent(uuid) to authenticated;
