-- Program ketiga: Kelas Al-Quran individu (dewasa dan kanak-kanak).
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.halaqah'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%category%'
  loop execute format('alter table public.halaqah drop constraint %I', c); end loop;
  for c in select conname from pg_constraint
           where conrelid = 'public.hafazan_records'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%category%'
  loop execute format('alter table public.hafazan_records drop constraint %I', c); end loop;
end $$;

alter table public.halaqah add constraint halaqah_category_check
  check (category in ('mengaji', 'tahfiz', 'individu'));
alter table public.hafazan_records add constraint hafazan_records_category_check
  check (category in ('mengaji', 'tahfiz', 'individu'));
