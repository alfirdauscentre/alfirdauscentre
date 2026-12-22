-- Pentadbir boleh memadam mana-mana akaun pengguna kecuali akaun sendiri.
-- Rekod pelajar, kehadiran, bacaan dan yuran kekal. Pautan guru -> akaun dan pautan ibu bapa -> anak terputus.
create or replace function public.admin_delete_user(target uuid)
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
  if not exists (select 1 from public.profiles where id = target) then
    raise exception 'akaun tidak ditemui';
  end if;
  delete from auth.users where id = target;
end
$$;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
