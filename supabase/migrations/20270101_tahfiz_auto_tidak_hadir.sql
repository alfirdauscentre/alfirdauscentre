-- Tahfiz: pukul 11 pagi waktu Malaysia (03:00 UTC), pelajar kelas tahfiz yang belum ditanda pada hari kelas -> tidak hadir.
create extension if not exists pg_cron;
create or replace function private.tahfiz_auto_absent(p_day date default null)
returns int language plpgsql security definer set search_path = '' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Kuala_Lumpur')::date);
  hari text := (array['ahad','isnin','selasa','rabu','khamis','jumaat','sabtu'])[extract(dow from d)::int + 1];
  n int;
begin
  insert into public.attendance (student_id, attended_on, status, note)
  select distinct s.id, d, 'tidak_hadir', 'Auto: tidak ditanda sebelum 11 pagi'
  from public.halaqah h
  join public.student_classes sc on sc.halaqah_id = h.id
  join public.students s on s.id = sc.student_id and s.status = 'aktif'
  where h.category = 'tahfiz' and lower(coalesce(h.schedule, '')) like '%' || hari || '%'
    and not exists (select 1 from public.attendance a where a.student_id = s.id and a.attended_on = d)
  on conflict (student_id, attended_on) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.tahfiz_auto_absent(date) from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'tahfiz-auto-tidak-hadir';
select cron.schedule('tahfiz-auto-tidak-hadir', '0 3 * * *', $$select private.tahfiz_auto_absent()$$);
