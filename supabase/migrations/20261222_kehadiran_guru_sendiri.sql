-- Guru mengesahkan kehadiran sendiri dari portal (selain kiosk imbas muka).
-- Guru boleh melihat rekod kehadiran sendiri.

create policy "guru lihat kehadiran sendiri" on public.teacher_attendance for select to authenticated
  using (exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = (select auth.uid())));

create or replace function public.teacher_self_clock(p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  row_att public.teacher_attendance;
begin
  if not (select private.is_staff()) then
    raise exception 'permission denied: hanya guru';
  end if;
  select * into t from public.teachers where profile_id = (select auth.uid()) and is_active;
  if t.id is null then
    raise exception 'akaun anda belum dipautkan kepada rekod guru. Minta pentadbir pautkan di halaman Guru';
  end if;
  select * into row_att from public.teacher_attendance where teacher_id = t.id and work_date = today;

  if p_action = 'masuk' then
    if row_att.id is not null then
      return jsonb_build_object('action', 'sudah', 'at', row_att.clock_in, 'clock_out', row_att.clock_out);
    end if;
    insert into public.teacher_attendance (teacher_id, work_date, clock_in)
    values (t.id, today, now()) returning * into row_att;
    return jsonb_build_object('action', 'masuk', 'at', row_att.clock_in);
  elsif p_action = 'keluar' then
    if row_att.id is null then
      raise exception 'sahkan kehadiran (masuk) dahulu';
    end if;
    update public.teacher_attendance set clock_out = now() where id = row_att.id returning * into row_att;
    return jsonb_build_object('action', 'keluar', 'at', row_att.clock_out, 'clock_in', row_att.clock_in);
  end if;
  raise exception 'tindakan tidak sah';
end
$$;
revoke all on function public.teacher_self_clock(text) from public, anon;
grant execute on function public.teacher_self_clock(text) to authenticated;
