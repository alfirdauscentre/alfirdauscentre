-- Peranan ustaz, pengumuman untuk pengguna yang dipautkan sahaja, dan buang paparan tidak digunakan.
-- Jalankan selepas 20261219_init_sistem_tahfiz.sql (Supabase > SQL Editor).

-- 1) Peranan baharu: 'ustaz' boleh merekod kehadiran, hafazan dan juzuk,
--    tetapi tidak boleh mengurus pelajar, yuran, pengumuman atau ibu bapa.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'ustaz', 'penjaga'));

create function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select role in ('admin', 'ustaz') from public.profiles where id = (select auth.uid())), false)
$$;
revoke execute on function private.is_staff() from public, anon;
grant execute on function private.is_staff() to authenticated;

-- Hanya pengguna yang dipautkan kepada sekurang-kurangnya seorang pelajar
create function private.is_linked_guardian() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.student_guardians where guardian_id = (select auth.uid()))
$$;
revoke execute on function private.is_linked_guardian() from public, anon;
grant execute on function private.is_linked_guardian() to authenticated;

-- Ustaz boleh membaca pelajar dan rekod pengajian (bukan yuran)
drop policy "admin atau penjaga lihat pelajar" on public.students;
create policy "staf atau penjaga lihat pelajar" on public.students
  for select to authenticated using (private.is_staff() or private.is_guardian_of(id));

drop policy "admin atau penjaga lihat juzuk" on public.juz_progress;
create policy "staf atau penjaga lihat juzuk" on public.juz_progress
  for select to authenticated using (private.is_staff() or private.is_guardian_of(student_id));

drop policy "admin atau penjaga lihat kehadiran" on public.attendance;
create policy "staf atau penjaga lihat kehadiran" on public.attendance
  for select to authenticated using (private.is_staff() or private.is_guardian_of(student_id));

drop policy "admin atau penjaga lihat hafazan" on public.hafazan_records;
create policy "staf atau penjaga lihat hafazan" on public.hafazan_records
  for select to authenticated using (private.is_staff() or private.is_guardian_of(student_id));

-- Ustaz boleh menulis kehadiran, hafazan dan juzuk
do $$
declare t text;
begin
  foreach t in array array['juz_progress', 'attendance', 'hafazan_records'] loop
    execute format('drop policy "admin tambah" on public.%I', t);
    execute format('drop policy "admin kemas kini" on public.%I', t);
    execute format('create policy "staf tambah" on public.%I for insert to authenticated with check (private.is_staff())', t);
    execute format('create policy "staf kemas kini" on public.%I for update to authenticated using (private.is_staff()) with check (private.is_staff())', t);
  end loop;
end
$$;
-- Mengosongkan petak juzuk memadam baris, jadi ustaz perlu boleh memadam juzuk
drop policy "admin padam" on public.juz_progress;
create policy "staf padam" on public.juz_progress
  for delete to authenticated using (private.is_staff());

-- 2) Pengumuman dan halaqah: hanya staf atau ibu bapa yang sudah dipautkan
drop policy "semua boleh lihat pengumuman" on public.announcements;
create policy "staf atau penjaga dipautkan lihat pengumuman" on public.announcements
  for select to authenticated using (private.is_staff() or private.is_linked_guardian());

drop policy "semua boleh lihat halaqah" on public.halaqah;
create policy "staf atau penjaga dipautkan lihat halaqah" on public.halaqah
  for select to authenticated using (private.is_staff() or private.is_linked_guardian());

-- 3) Pentadbir menukar peranan pengguna melalui aplikasi
create function public.set_user_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'permission denied: hanya pentadbir boleh menukar peranan';
  end if;
  if new_role not in ('admin', 'ustaz', 'penjaga') then
    raise exception 'peranan tidak sah: %', new_role;
  end if;
  if target = (select auth.uid()) then
    raise exception 'permission denied: anda tidak boleh menukar peranan sendiri';
  end if;
  update public.profiles set role = new_role where id = target;
end
$$;
revoke execute on function public.set_user_role(uuid, text) from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated;

-- 4) Paparan ini tidak digunakan oleh aplikasi
drop view if exists public.student_overview;
