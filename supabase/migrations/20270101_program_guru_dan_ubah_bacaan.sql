-- Program yang diajar oleh setiap guru (kosong = semua program), dan guru boleh padam rekod bacaan 7 hari kebelakangan.
alter table public.teachers add column if not exists programs text[];
alter table public.teachers drop constraint if exists teachers_programs_check;
alter table public.teachers add constraint teachers_programs_check check (programs is null or programs <@ array['mengaji','tahfiz','individu']);
drop policy if exists "staf padam rekod baharu" on public.hafazan_records;
create policy "staf padam rekod baharu" on public.hafazan_records for delete to authenticated
  using ((select private.is_staff()) and recorded_on >= ((now() at time zone 'Asia/Kuala_Lumpur')::date - 7));
