-- Pendaftaran staf: guru isi nama, telefon dan jantina semasa daftar.
-- Pentadbir luluskan dengan satu tekan: peranan Ustaz + rekod guru dicipta dan dipautkan.
alter table public.profiles add column if not exists staff_request boolean not null default false;
alter table public.profiles add column if not exists gender text check (gender in ('L', 'P'));

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare g text := upper(coalesce(new.raw_user_meta_data ->> 'gender', ''));
begin
  insert into public.profiles (id, full_name, email, phone, gender, staff_request)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30), ''),
    case when g in ('L', 'P') then g end,
    coalesce(new.raw_user_meta_data ->> 'signup_as', '') = 'staf');
  return new;
end $$;

-- Luluskan permohonan staf: tetapkan peranan dan cipta/pautkan rekod guru.
create or replace function public.approve_staff(target uuid, p_role text default 'ustaz')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p record; tid uuid;
begin
  if not (select private.is_admin()) then raise exception 'permission denied: hanya pentadbir'; end if;
  if p_role not in ('ustaz', 'admin') then raise exception 'peranan tidak sah'; end if;
  if target = (select auth.uid()) then raise exception 'tidak boleh meluluskan akaun sendiri'; end if;
  select * into p from public.profiles where id = target;
  if p.id is null then raise exception 'akaun tidak ditemui'; end if;
  update public.profiles set role = p_role, staff_request = false where id = target;
  select id into tid from public.teachers where profile_id = target;
  if tid is null then
    insert into public.teachers (full_name, phone, gender, profile_id, is_active)
    values (coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.gender, target, true)
    returning id into tid;
  end if;
  return jsonb_build_object('ok', true, 'teacher_id', tid);
end $$;
revoke all on function public.approve_staff(uuid, text) from public, anon;
grant execute on function public.approve_staff(uuid, text) to authenticated;

-- Tolak permohonan (akaun kekal sebagai ibu bapa biasa; boleh dipadam berasingan).
create or replace function public.reject_staff(target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'permission denied: hanya pentadbir'; end if;
  update public.profiles set staff_request = false where id = target;
end $$;
revoke all on function public.reject_staff(uuid) from public, anon;
grant execute on function public.reject_staff(uuid) to authenticated;
