-- Seorang pelajar boleh berada dalam beberapa kelas.
-- students.halaqah_id dikekalkan sebagai "kelas utama" (kelas pertama), untuk keserasian.
create table if not exists public.student_classes (
  student_id uuid not null references public.students (id) on delete cascade,
  halaqah_id uuid not null references public.halaqah (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, halaqah_id)
);
create index if not exists student_classes_halaqah_idx on public.student_classes (halaqah_id);

alter table public.student_classes enable row level security;

create policy "staf atau penjaga lihat kelas pelajar" on public.student_classes
  for select to authenticated
  using (private.is_staff() or private.is_guardian_of(student_id));
create policy "admin tambah" on public.student_classes
  for insert to authenticated with check (private.is_admin());
create policy "admin padam" on public.student_classes
  for delete to authenticated using (private.is_admin());

revoke all on public.student_classes from anon, authenticated;
grant select, insert, delete on public.student_classes to authenticated;

-- Pindahkan kelas sedia ada
insert into public.student_classes (student_id, halaqah_id)
select id, halaqah_id from public.students where halaqah_id is not null
on conflict do nothing;
