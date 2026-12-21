-- Kategori kelas (mengaji / tahfiz), muka surat dan pengajar pada setiap rekod bacaan.

-- 1) Kategori pada halaqah
alter table public.halaqah
  add column if not exists category text not null default 'tahfiz'
  check (category in ('mengaji', 'tahfiz'));

-- 2) Rekod bacaan: kategori, pengajar, buku Iqra dan muka surat
alter table public.hafazan_records
  add column if not exists category text not null default 'tahfiz' check (category in ('mengaji', 'tahfiz')),
  add column if not exists teacher_id uuid references public.teachers (id) on delete set null,
  add column if not exists teacher_name text,
  add column if not exists iqra_book smallint check (iqra_book between 1 and 6),
  add column if not exists page_from smallint check (page_from between 1 and 604),
  add column if not exists page_to smallint check (page_to between 1 and 604);

-- Jenis baharu: iqra dan tilawah (bacaan Al-Quran) untuk kelas mengaji
alter table public.hafazan_records drop constraint if exists hafazan_records_kind_check;
alter table public.hafazan_records add constraint hafazan_records_kind_check
  check (kind in ('sabaq', 'sabqi', 'manzil', 'iqra', 'tilawah'));

-- Iqra tiada surah/ayat, jadi lajur ini kini pilihan
alter table public.hafazan_records alter column surah drop not null;
alter table public.hafazan_records alter column ayat_from drop not null;
alter table public.hafazan_records alter column ayat_to drop not null;

alter table public.hafazan_records add constraint hafazan_records_page_order
  check (page_to is null or page_from is null or page_to >= page_from);
alter table public.hafazan_records add constraint hafazan_records_kind_fields check (
  case
    when kind = 'iqra' then iqra_book is not null and page_from is not null
    when kind = 'tilawah' then page_from is not null
    else surah is not null and ayat_from is not null and ayat_to is not null
  end
);

create index if not exists hafazan_teacher_idx on public.hafazan_records (teacher_id);

-- 3) Ustaz / ustazah boleh melihat senarai guru untuk memilih pengajar.
--    Ibu bapa tidak membaca jadual guru; mereka melihat nama pengajar yang disimpan pada rekod (teacher_name).
drop policy if exists "staf lihat guru" on public.teachers;
create policy "staf lihat guru" on public.teachers
  for select to authenticated
  using (private.is_staff());
