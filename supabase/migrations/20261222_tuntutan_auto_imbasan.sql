-- Tuntutan automatik daripada kehadiran guru (imbasan muka di kiosk).
-- Bila guru imbas KELUAR, sistem semak kelas yang diajar guru itu (teacher_classes) mengikut jadual hari itu:
--  * Kelas berjadual (cth "Selasa, Rabu & Khamis, 7.15-8.15 malam"): dituntut jika guru hadir sekurang-kurangnya
--    separuh tempoh kelas (masuk boleh 15 minit awal). Jam = jam setiap sesi kelas.
--  * Kelas tanpa waktu tetap (cth individu "Mengikut slot"): jam sebenar hadir (dibundarkan ke 15 minit)
--    tolak jam kelas berjadual yang sudah dituntut.
-- Tuntutan berstatus "menunggu" untuk kelulusan pentadbir. Tiada tuntutan berganda.

create table if not exists public.teacher_classes (
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  halaqah_id uuid not null references public.halaqah(id) on delete cascade,
  primary key (teacher_id, halaqah_id)
);
create index if not exists teacher_classes_halaqah on public.teacher_classes (halaqah_id);
alter table public.teacher_classes enable row level security;
create policy "staf lihat" on public.teacher_classes for select to authenticated using ((select private.is_staff()));
create policy "admin tambah" on public.teacher_classes for insert to authenticated with check ((select private.is_admin()));
create policy "admin padam" on public.teacher_classes for delete to authenticated using ((select private.is_admin()));
grant select, insert, delete on public.teacher_classes to authenticated;

-- Waktu kelas (minit dari tengah malam) daripada teks jadual
create or replace function private.class_slot(sch text, out s int, out e int)
language plpgsql immutable set search_path = '' as $$
declare m text[]; p1 text; p2 text; h1 int; h2 int;
begin
  m := regexp_match(coalesce(sch, ''), '(\d{1,2})[.:](\d{2})\s*(pagi|petang|malam|tengah hari)?\s*[-–]\s*(\d{1,2})[.:](\d{2})\s*(pagi|petang|malam|tengah hari)?', 'i');
  if m is null then s := null; e := null; return; end if;
  p1 := lower(coalesce(m[3], m[6], '')); p2 := lower(coalesce(m[6], m[3], ''));
  h1 := m[1]::int; h2 := m[4]::int;
  if p1 in ('petang', 'malam') and h1 < 12 then h1 := h1 + 12; end if;
  if p2 in ('petang', 'malam') and h2 < 12 then h2 := h2 + 12; end if;
  s := h1 * 60 + m[2]::int; e := h2 * 60 + m[5]::int;
end $$;

create or replace function private.auto_claims(att uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  a record; c record; ind record;
  ci int; co int; ov int; n int := 0; matched numeric := 0; worked numeric;
  dname text; note text;
begin
  select * into a from public.teacher_attendance where id = att;
  if a.id is null or a.clock_out is null then return 0; end if;
  ci := extract(hour from (a.clock_in at time zone 'Asia/Kuala_Lumpur'))::int * 60 + extract(minute from (a.clock_in at time zone 'Asia/Kuala_Lumpur'))::int;
  co := extract(hour from (a.clock_out at time zone 'Asia/Kuala_Lumpur'))::int * 60 + extract(minute from (a.clock_out at time zone 'Asia/Kuala_Lumpur'))::int;
  if co <= ci then return 0; end if;
  dname := (array['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'])[extract(dow from a.work_date)::int + 1];
  note := format('Auto: imbasan muka (masuk %s, keluar %s)',
    to_char(a.clock_in at time zone 'Asia/Kuala_Lumpur', 'HH24:MI'), to_char(a.clock_out at time zone 'Asia/Kuala_Lumpur', 'HH24:MI'));

  -- Kelas berjadual pada hari itu
  for c in
    select h.id, h.name, h.schedule, h.hourly_rate, h.session_hours, sl.s, sl.e
    from public.teacher_classes tc
    join public.halaqah h on h.id = tc.halaqah_id
    cross join lateral private.class_slot(h.schedule) sl
    where tc.teacher_id = a.teacher_id and sl.s is not null
      and h.schedule ~* ('\m' || dname || '\M')
    order by sl.s
  loop
    ov := least(co, c.e) - greatest(ci, c.s - 15);
    if ov >= (c.e - c.s) * 0.5 then
      matched := matched + coalesce(c.session_hours, 1);
      if not exists (select 1 from public.teacher_claims x where x.teacher_id = a.teacher_id and x.halaqah_id = c.id
                     and x.work_date = a.work_date and x.status <> 'ditolak') then
        insert into public.teacher_claims (teacher_id, halaqah_id, class_name, work_date, hours, rate, note, status)
        values (a.teacher_id, c.id, c.name, a.work_date, coalesce(c.session_hours, 1), coalesce(c.hourly_rate, 18), note, 'menunggu');
        n := n + 1;
      end if;
    end if;
  end loop;

  -- Kelas tanpa waktu tetap (individu): jam sebenar yang berbaki
  select h.id, h.name, h.hourly_rate into ind
  from public.teacher_classes tc
  join public.halaqah h on h.id = tc.halaqah_id
  cross join lateral private.class_slot(h.schedule) sl
  where tc.teacher_id = a.teacher_id and sl.s is null
  order by h.name limit 1;
  if ind.id is not null then
    worked := round(((co - ci) / 60.0) * 4) / 4 - matched;
    if worked >= 0.5 and not exists (select 1 from public.teacher_claims x where x.teacher_id = a.teacher_id and x.halaqah_id = ind.id
                                     and x.work_date = a.work_date and x.status <> 'ditolak') then
      insert into public.teacher_claims (teacher_id, halaqah_id, class_name, work_date, hours, rate, note, status)
      values (a.teacher_id, ind.id, ind.name, a.work_date, least(worked, 12), coalesce(ind.hourly_rate, 18), note, 'menunggu');
      n := n + 1;
    end if;
  end if;
  return n;
end $$;
revoke all on function private.auto_claims(uuid) from public, anon, authenticated;

-- teacher_clock: sama seperti sebelum ini, tambah tuntutan automatik semasa imbas keluar
create or replace function public.teacher_clock(descriptor double precision[])
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  caller_role text;
  best_teacher uuid;
  best_dist double precision;
  t record;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  row_att public.teacher_attendance;
  threshold constant double precision := 0.5;
  n int := 0;
begin
  select role into caller_role from public.profiles where id = (select auth.uid());
  if caller_role is null or caller_role not in ('admin', 'kiosk') then
    raise exception 'permission denied: hanya peranti kiosk atau pentadbir boleh mengimbas';
  end if;
  if descriptor is null or array_length(descriptor, 1) <> 128 then
    raise exception 'data muka tidak sah';
  end if;

  select f.teacher_id, sqrt(sum((d.x - f.descriptor[d.i]) ^ 2))
    into best_teacher, best_dist
  from public.teacher_faces f
  join public.teachers te on te.id = f.teacher_id and te.is_active
  cross join lateral unnest(teacher_clock.descriptor) with ordinality as d(x, i)
  group by f.id, f.teacher_id
  order by 2
  limit 1;

  if best_teacher is null or best_dist > threshold then
    return jsonb_build_object('matched', false);
  end if;

  select * into t from public.teachers where id = best_teacher;
  select * into row_att from public.teacher_attendance where teacher_id = best_teacher and work_date = today;

  if row_att.id is null then
    insert into public.teacher_attendance (teacher_id, work_date, clock_in, in_distance)
    values (best_teacher, today, now(), best_dist) returning * into row_att;
    return jsonb_build_object('matched', true, 'action', 'masuk', 'name', t.full_name, 'at', row_att.clock_in,
      'late', (row_att.clock_in at time zone 'Asia/Kuala_Lumpur')::time > t.start_time);
  end if;

  if now() - coalesce(row_att.clock_out, row_att.clock_in) < interval '2 minutes' then
    return jsonb_build_object('matched', true, 'action', 'sudah', 'name', t.full_name,
      'at', coalesce(row_att.clock_out, row_att.clock_in));
  end if;

  update public.teacher_attendance set clock_out = now(), out_distance = best_dist
  where id = row_att.id returning * into row_att;
  begin
    n := private.auto_claims(row_att.id);
  exception when others then
    n := 0; -- kehadiran tetap direkod walaupun tuntutan gagal
  end;
  return jsonb_build_object('matched', true, 'action', 'keluar', 'name', t.full_name, 'at', row_att.clock_out,
    'clock_in', row_att.clock_in, 'claims', n);
end
$function$;
