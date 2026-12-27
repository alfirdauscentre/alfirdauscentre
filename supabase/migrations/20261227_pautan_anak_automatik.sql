-- Ibu bapa isi nama dan tarikh lahir anak semasa daftar; sistem pautkan secara automatik
-- jika nama sepadan dengan tepat (dan tarikh lahir / telefon tidak bercanggah).
-- Jika tidak pasti, permohonan masuk ke senarai pentadbir dengan cadangan nama terdekat.
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.parent_link_requests (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  child_name text not null check (length(child_name) between 2 and 120),
  child_dob date,
  relationship text not null default 'Penjaga',
  status text not null default 'menunggu' check (status in ('menunggu', 'dipautkan', 'ditolak')),
  student_id uuid references public.students(id) on delete set null,
  auto boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists plr_guardian_idx on public.parent_link_requests (guardian_id);
create index if not exists plr_status_idx on public.parent_link_requests (status);
alter table public.parent_link_requests enable row level security;
drop policy if exists "admin urus permohonan pautan" on public.parent_link_requests;
create policy "admin urus permohonan pautan" on public.parent_link_requests for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "ibu bapa lihat permohonan sendiri" on public.parent_link_requests;
create policy "ibu bapa lihat permohonan sendiri" on public.parent_link_requests for select to authenticated
  using (guardian_id = (select auth.uid()));

-- Nama dinormalkan: huruf kecil, buang bin/binti/bt/b. dan tanda baca
create or replace function private.norm_name(n text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
    regexp_replace(' ' || lower(coalesce(n, '')) || ' ', '[\s.@''`-]+(bin|binti|bte|bt|b|ibni|binte)[\s.@''`-]+', ' ', 'g'),
    '[^a-z0-9]', '', 'g');
$$;

-- Cuba pautkan seorang anak. Pulangkan student_id jika dipautkan, null jika perlu semakan pentadbir.
create or replace function private.claim_child(p_guardian uuid, p_name text, p_dob date, p_rel text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  k text := private.norm_name(p_name);
  cand uuid; n int; st record; ph text; req uuid;
begin
  if length(k) < 3 then return null; end if;
  select phone into ph from public.profiles where id = p_guardian;
  select count(*), min(s.id::text)::uuid into n, cand
    from public.students s where s.status = 'aktif' and private.norm_name(s.full_name) = k;
  insert into public.parent_link_requests (guardian_id, child_name, child_dob, relationship)
    values (p_guardian, left(trim(p_name), 120), p_dob, coalesce(nullif(p_rel, ''), 'Penjaga')) returning id into req;
  if n <> 1 then return null; end if;
  select * into st from public.students where id = cand;
  -- Tidak automatik jika maklumat sedia ada bercanggah
  if st.date_of_birth is not null and p_dob is not null and st.date_of_birth <> p_dob then return null; end if;
  if st.parent_phone is not null and ph is not null
     and regexp_replace(st.parent_phone, '\D', '', 'g') <> regexp_replace(ph, '\D', '', 'g') then return null; end if;
  insert into public.student_guardians (student_id, guardian_id, relationship)
    values (cand, p_guardian, coalesce(nullif(p_rel, ''), 'Penjaga')) on conflict do nothing;
  update public.students set
    date_of_birth = coalesce(date_of_birth, p_dob),
    parent_phone = coalesce(parent_phone, ph),
    parent_name = coalesce(parent_name, (select nullif(full_name, '') from public.profiles where id = p_guardian))
    where id = cand;
  update public.parent_link_requests set status = 'dipautkan', student_id = cand, auto = true where id = req;
  return cand;
end $$;

-- Daftar akaun: simpan profil, kemudian proses senarai anak (ibu bapa)
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare g text := upper(coalesce(new.raw_user_meta_data ->> 'gender', '')); kid jsonb; d date;
begin
  insert into public.profiles (id, full_name, email, phone, gender, staff_request)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30), ''),
    case when g in ('L', 'P') then g end,
    coalesce(new.raw_user_meta_data ->> 'signup_as', '') = 'staf');
  if jsonb_typeof(new.raw_user_meta_data -> 'kids') = 'array' then
    for kid in select * from jsonb_array_elements(new.raw_user_meta_data -> 'kids') limit 8 loop
      begin d := nullif(kid ->> 'dob', '')::date; exception when others then d := null; end;
      if length(trim(coalesce(kid ->> 'name', ''))) >= 2 then
        perform private.claim_child(new.id, kid ->> 'name', d, new.raw_user_meta_data ->> 'relationship');
      end if;
    end loop;
  end if;
  return new;
end $$;

-- Ibu bapa yang sudah log masuk boleh menambah anak sendiri
create or replace function public.parent_add_child(p_name text, p_dob date default null, p_rel text default 'Penjaga')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r text; sid uuid; n int;
begin
  select role into r from public.profiles where id = (select auth.uid());
  if r is distinct from 'penjaga' then raise exception 'hanya akaun ibu bapa'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'isi nama anak'; end if;
  select count(*) into n from public.parent_link_requests where guardian_id = (select auth.uid()) and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'terlalu banyak permohonan hari ini. Hubungi pihak pusat'; end if;
  if p_rel not in ('Bapa', 'Ibu', 'Penjaga') then p_rel := 'Penjaga'; end if;
  sid := private.claim_child((select auth.uid()), p_name, p_dob, p_rel);
  return jsonb_build_object('linked', sid is not null);
end $$;
revoke all on function public.parent_add_child(text, date, text) from public, anon;
grant execute on function public.parent_add_child(text, date, text) to authenticated;

-- Cadangan pelajar terdekat untuk permohonan yang belum dipautkan (pentadbir)
create or replace function public.link_suggestions(p_request uuid)
returns table (student_id uuid, full_name text, score real) language sql stable security definer set search_path = '' as $$
  select s.id, s.full_name, extensions.similarity(private.norm_name(s.full_name), private.norm_name(r.child_name))
  from public.parent_link_requests r, public.students s
  where r.id = p_request and (select private.is_admin()) and s.status = 'aktif'
  order by 3 desc limit 4;
$$;
revoke all on function public.link_suggestions(uuid) from public, anon;
grant execute on function public.link_suggestions(uuid) to authenticated;

-- Pentadbir sahkan pautan (satu tekan)
create or replace function public.approve_link(p_request uuid, p_student uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r record; ph text;
begin
  if not (select private.is_admin()) then raise exception 'permission denied: hanya pentadbir'; end if;
  select * into r from public.parent_link_requests where id = p_request;
  if r.id is null then raise exception 'permohonan tidak ditemui'; end if;
  select phone into ph from public.profiles where id = r.guardian_id;
  insert into public.student_guardians (student_id, guardian_id, relationship)
    values (p_student, r.guardian_id, r.relationship) on conflict do nothing;
  update public.students set date_of_birth = coalesce(date_of_birth, r.child_dob), parent_phone = coalesce(parent_phone, ph),
    parent_name = coalesce(parent_name, (select nullif(full_name, '') from public.profiles where id = r.guardian_id))
    where id = p_student;
  update public.parent_link_requests set status = 'dipautkan', student_id = p_student where id = p_request;
end $$;
revoke all on function public.approve_link(uuid, uuid) from public, anon;
grant execute on function public.approve_link(uuid, uuid) to authenticated;

grant select, insert, update, delete on public.parent_link_requests to authenticated;
grant select on public.family_pay_links to authenticated;
