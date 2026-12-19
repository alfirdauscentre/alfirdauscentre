-- Sistem pengurusan pusat tahfiz: skema, RLS dan kebenaran
-- (salinan migrasi "init_sistem_tahfiz" yang telah dipasang pada projek Supabase)

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role text not null default 'penjaga' check (role in ('admin', 'penjaga')),
  created_at timestamptz not null default now()
);

create table public.halaqah (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  teacher_name text,
  schedule text,
  created_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  date_of_birth date,
  halaqah_id uuid references public.halaqah (id) on delete set null,
  status text not null default 'aktif' check (status in ('aktif', 'tamat', 'berhenti')),
  enrolled_at date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);
create index students_halaqah_idx on public.students (halaqah_id);

create table public.student_guardians (
  student_id uuid not null references public.students (id) on delete cascade,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  relationship text,
  primary key (student_id, guardian_id)
);
create index student_guardians_guardian_idx on public.student_guardians (guardian_id);

create table public.juz_progress (
  student_id uuid not null references public.students (id) on delete cascade,
  juz smallint not null check (juz between 1 and 30),
  status text not null check (status in ('sedang', 'selesai')),
  updated_at timestamptz not null default now(),
  primary key (student_id, juz)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  attended_on date not null default current_date,
  status text not null check (status in ('hadir', 'lewat', 'tidak_hadir', 'sakit')),
  note text,
  unique (student_id, attended_on)
);
create index attendance_date_idx on public.attendance (attended_on);

create table public.hafazan_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  recorded_on date not null default current_date,
  kind text not null check (kind in ('sabaq', 'sabqi', 'manzil')),
  surah text not null,
  ayat_from smallint not null check (ayat_from > 0),
  ayat_to smallint not null,
  grade text not null check (grade in ('mumtaz', 'jayyid_jiddan', 'jayyid', 'maqbul', 'rasib')),
  teacher_note text,
  created_at timestamptz not null default now(),
  check (ayat_to >= ayat_from)
);
create index hafazan_student_idx on public.hafazan_records (student_id, recorded_on desc);

create table public.fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  period date not null,
  amount numeric(10, 2) not null check (amount >= 0),
  status text not null default 'belum_bayar' check (status in ('belum_bayar', 'dibayar')),
  paid_on date,
  reference text,
  unique (student_id, period)
);
create index fees_period_idx on public.fees (period);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- Fungsi bantuan (schema private, tidak didedahkan melalui API)
create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select role = 'admin' from public.profiles where id = (select auth.uid())), false)
$$;

create function private.is_guardian_of(sid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.student_guardians
    where student_id = sid and guardian_id = (select auth.uid())
  )
$$;

revoke execute on function private.is_admin() from public, anon;
revoke execute on function private.is_guardian_of(uuid) from public, anon;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_guardian_of(uuid) to authenticated;

-- Profil dicipta automatik semasa pendaftaran. Peranan sentiasa 'penjaga'.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email);
  return new;
end
$$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Paparan ringkasan pelajar (mengikut RLS pengguna)
create view public.student_overview with (security_invoker = true) as
select s.*,
  (select count(*) from public.juz_progress p where p.student_id = s.id and p.status = 'selesai')::int as juz_selesai,
  (select count(*) from public.juz_progress p where p.student_id = s.id and p.status = 'sedang')::int as juz_sedang
from public.students s;

-- RLS
alter table public.profiles enable row level security;
alter table public.halaqah enable row level security;
alter table public.students enable row level security;
alter table public.student_guardians enable row level security;
alter table public.juz_progress enable row level security;
alter table public.attendance enable row level security;
alter table public.hafazan_records enable row level security;
alter table public.fees enable row level security;
alter table public.announcements enable row level security;

create policy "profil sendiri atau admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());
create policy "kemas kini profil sendiri" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "semua boleh lihat halaqah" on public.halaqah
  for select to authenticated using (true);
create policy "semua boleh lihat pengumuman" on public.announcements
  for select to authenticated using (true);

create policy "admin atau penjaga lihat pelajar" on public.students
  for select to authenticated
  using (private.is_admin() or private.is_guardian_of(id));
create policy "admin atau penjaga lihat pautan" on public.student_guardians
  for select to authenticated
  using (guardian_id = (select auth.uid()) or private.is_admin());

create policy "admin atau penjaga lihat juzuk" on public.juz_progress
  for select to authenticated
  using (private.is_admin() or private.is_guardian_of(student_id));
create policy "admin atau penjaga lihat kehadiran" on public.attendance
  for select to authenticated
  using (private.is_admin() or private.is_guardian_of(student_id));
create policy "admin atau penjaga lihat hafazan" on public.hafazan_records
  for select to authenticated
  using (private.is_admin() or private.is_guardian_of(student_id));
create policy "admin atau penjaga lihat yuran" on public.fees
  for select to authenticated
  using (private.is_admin() or private.is_guardian_of(student_id));

-- Hanya admin boleh menambah, mengemas kini dan memadam
do $$
declare t text;
begin
  foreach t in array array['halaqah', 'students', 'student_guardians', 'juz_progress',
                           'attendance', 'hafazan_records', 'fees', 'announcements'] loop
    execute format('create policy "admin tambah" on public.%I for insert to authenticated with check (private.is_admin())', t);
    execute format('create policy "admin kemas kini" on public.%I for update to authenticated using (private.is_admin()) with check (private.is_admin())', t);
    execute format('create policy "admin padam" on public.%I for delete to authenticated using (private.is_admin())', t);
  end loop;
end
$$;

-- Kebenaran jadual: tiada akses untuk pengguna tanpa log masuk
revoke all on public.profiles, public.halaqah, public.students, public.student_guardians,
  public.juz_progress, public.attendance, public.hafazan_records, public.fees,
  public.announcements, public.student_overview from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant select on public.student_overview to authenticated;
grant select, insert, update, delete on public.halaqah, public.students,
  public.student_guardians, public.juz_progress, public.attendance,
  public.hafazan_records, public.fees, public.announcements to authenticated;
