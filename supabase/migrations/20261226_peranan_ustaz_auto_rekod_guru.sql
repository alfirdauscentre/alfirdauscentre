-- Bila peranan ditukar kepada Ustaz, rekod guru dicipta dan dipautkan secara automatik.
create or replace function public.set_user_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  if not private.is_admin() then
    raise exception 'permission denied: hanya pentadbir boleh menukar peranan';
  end if;
  if new_role not in ('admin', 'ustaz', 'penjaga', 'kiosk') then
    raise exception 'peranan tidak sah: %', new_role;
  end if;
  if target = (select auth.uid()) then
    raise exception 'permission denied: anda tidak boleh menukar peranan sendiri';
  end if;
  update public.profiles set role = new_role, staff_request = false where id = target returning * into p;
  if new_role = 'ustaz' and not exists (select 1 from public.teachers where profile_id = target) then
    insert into public.teachers (full_name, phone, gender, profile_id, is_active)
    values (coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.gender, target, true);
  end if;
end $$;

insert into public.teachers (full_name, phone, gender, profile_id, is_active)
select coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.gender, p.id, true
from public.profiles p
where p.role = 'ustaz' and not exists (select 1 from public.teachers t where t.profile_id = p.id);

-- Guru boleh pilih panggilan sendiri (Ustaz / Ustazah)
create or replace function public.teacher_set_gender(p_gender text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_staff()) then raise exception 'permission denied: hanya guru'; end if;
  if p_gender not in ('L', 'P') then raise exception 'pilihan tidak sah'; end if;
  update public.teachers set gender = p_gender where profile_id = (select auth.uid());
  update public.profiles set gender = p_gender where id = (select auth.uid());
end $$;
revoke all on function public.teacher_set_gender(text) from public, anon;
grant execute on function public.teacher_set_gender(text) to authenticated;
