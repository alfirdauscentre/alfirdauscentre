-- Guru mengisi tuntutan sendiri. Aliran status: menunggu (guru hantar) -> belum (diluluskan, belum dibayar)
-- -> dibayar; atau ditolak. Kadar diambil daripada kelas di pelayan, bukan daripada guru.

-- Pautan rekod guru kepada akaun log masuk
alter table public.teachers add column if not exists profile_id uuid unique references public.profiles(id) on delete set null;

alter table public.teacher_claims drop constraint if exists teacher_claims_status_check;
alter table public.teacher_claims add constraint teacher_claims_status_check check (status in ('menunggu', 'belum', 'dibayar', 'ditolak'));
alter table public.teacher_claims add column if not exists reviewed_at timestamptz;

-- Guru nampak tuntutan sendiri; pentadbir nampak semua
drop policy if exists "admin lihat" on public.teacher_claims;
create policy "admin atau guru sendiri lihat" on public.teacher_claims for select to authenticated
  using ((select private.is_admin())
         or exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = (select auth.uid())));
-- Guru boleh padam tuntutan sendiri yang masih menunggu kelulusan
drop policy if exists "admin padam" on public.teacher_claims;
create policy "admin atau guru padam" on public.teacher_claims for delete to authenticated
  using ((select private.is_admin())
         or (status = 'menunggu' and exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = (select auth.uid()))));

-- Guru menghantar tuntutan melalui fungsi ini sahaja (tiada insert terus)
create or replace function public.submit_teacher_claim(p_halaqah uuid, p_date date, p_hours numeric, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record; h record; new_id uuid;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  if not (select private.is_staff()) then
    raise exception 'permission denied: hanya guru boleh menghantar tuntutan';
  end if;
  select * into t from public.teachers where profile_id = (select auth.uid()) and is_active;
  if t.id is null then
    raise exception 'akaun anda belum dipautkan kepada rekod guru. Minta pentadbir pautkan di halaman Guru';
  end if;
  select * into h from public.halaqah where id = p_halaqah;
  if h.id is null then raise exception 'kelas tidak ditemui'; end if;
  if p_date is null or p_date > today or p_date < today - 62 then
    raise exception 'tarikh mesti dalam tempoh 2 bulan lepas dan bukan pada masa hadapan';
  end if;
  if p_hours is null or p_hours <= 0 or p_hours > 12 then
    raise exception 'jumlah jam tidak sah';
  end if;
  if exists (select 1 from public.teacher_claims c where c.teacher_id = t.id and c.halaqah_id = h.id
             and c.work_date = p_date and c.status <> 'ditolak') then
    raise exception 'tuntutan untuk kelas dan tarikh ini sudah ada';
  end if;
  insert into public.teacher_claims (teacher_id, halaqah_id, class_name, work_date, hours, rate, note, status, created_by)
  values (t.id, h.id, h.name, p_date, round(p_hours, 2), coalesce(h.hourly_rate, 18), nullif(left(trim(coalesce(p_note, '')), 120), ''), 'menunggu', (select auth.uid()))
  returning id into new_id;
  return new_id;
end
$$;
revoke all on function public.submit_teacher_claim(uuid, date, numeric, text) from public, anon;
grant execute on function public.submit_teacher_claim(uuid, date, numeric, text) to authenticated;
