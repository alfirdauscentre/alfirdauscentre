-- Tuntutan (claim) gaji pengajar mengikut jam.
-- Kadar sejam disimpan pada setiap kelas; tuntutan menyimpan salinan kadar semasa direkod.
alter table public.halaqah
  add column if not exists hourly_rate numeric(8,2) not null default 18 check (hourly_rate >= 0),
  add column if not exists session_hours numeric(4,2) not null default 1 check (session_hours > 0);

update public.halaqah set session_hours = 3.5 where category = 'tahfiz';
update public.halaqah set hourly_rate = 25 where name = 'Individu Ustaz Mad';
update public.halaqah set hourly_rate = 20 where name = 'Individu Ustaz Muhaimin';

create table if not exists public.teacher_claims (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  halaqah_id uuid references public.halaqah(id) on delete set null,
  class_name text not null,
  work_date date not null,
  hours numeric(5,2) not null check (hours > 0 and hours <= 24),
  rate numeric(8,2) not null check (rate >= 0),
  amount numeric(10,2) generated always as (round(hours * rate, 2)) stored,
  note text,
  status text not null default 'belum' check (status in ('belum', 'dibayar')),
  paid_on date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists teacher_claims_teacher_date on public.teacher_claims (teacher_id, work_date);
create index if not exists teacher_claims_date on public.teacher_claims (work_date);
create index if not exists teacher_claims_halaqah on public.teacher_claims (halaqah_id);
create index if not exists teacher_claims_created_by on public.teacher_claims (created_by);

alter table public.teacher_claims enable row level security;
create policy "admin lihat" on public.teacher_claims for select to authenticated using ((select private.is_admin()));
create policy "admin tambah" on public.teacher_claims for insert to authenticated with check ((select private.is_admin()));
create policy "admin kemas kini" on public.teacher_claims for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin padam" on public.teacher_claims for delete to authenticated using ((select private.is_admin()));
grant select, insert, update, delete on public.teacher_claims to authenticated;
