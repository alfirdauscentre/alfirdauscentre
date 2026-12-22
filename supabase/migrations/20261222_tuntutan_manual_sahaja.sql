-- Atas permintaan pusat: tuntutan dibuat secara manual oleh guru (bukan automatik daripada imbasan muka),
-- terus disimpan sebagai "belum dibayar" tanpa langkah kelulusan. Pentadbir semak jumlah pada hujung bulan.

-- 1) teacher_clock kembali kepada kehadiran sahaja (tiada tuntutan automatik)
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
  return jsonb_build_object('matched', true, 'action', 'keluar', 'name', t.full_name, 'at', row_att.clock_out,
    'clock_in', row_att.clock_in);
end
$function$;
drop function if exists private.auto_claims(uuid);

-- 2) Tuntutan guru terus disimpan sebagai "belum" (dikira dalam jumlah bulanan)
create or replace function public.submit_teacher_claim(p_halaqah uuid, p_date date, p_hours numeric, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record; h record; new_id uuid;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  if not (select private.is_staff()) then
    raise exception 'permission denied: hanya guru boleh menghantar tuntutan';
  end if;
  select * into t from public.teachers where profile_id = (select auth.uid()) and is_active;
  if t.id is null then
    raise exception 'akaun anda belum dipautkan kepada rekod guru. Minta pentadbir pautkan di halaman Guru';
  end if;
  select * into h from public.halaqah where id = p_halaqah;
  if h.id is null then raise exception 'kelas tidak ditemui'; end if;
  if p_date is null or p_date > today or p_date < today - 62 then
    raise exception 'tarikh mesti dalam tempoh 2 bulan lepas dan bukan pada masa hadapan';
  end if;
  if p_hours is null or p_hours <= 0 or p_hours > 12 then
    raise exception 'jumlah jam tidak sah';
  end if;
  if exists (select 1 from public.teacher_claims c where c.teacher_id = t.id and c.halaqah_id = h.id
             and c.work_date = p_date and c.status <> 'ditolak') then
    raise exception 'tuntutan untuk kelas dan tarikh ini sudah ada';
  end if;
  insert into public.teacher_claims (teacher_id, halaqah_id, class_name, work_date, hours, rate, note, status, created_by)
  values (t.id, h.id, h.name, p_date, round(p_hours, 2), coalesce(h.hourly_rate, 18), nullif(left(trim(coalesce(p_note, '')), 120), ''), 'belum', (select auth.uid()))
  returning id into new_id;
  return new_id;
end
$$;

-- Tuntutan lama yang masih menunggu kelulusan dikira terus
update public.teacher_claims set status = 'belum' where status = 'menunggu';

-- 3) Guru boleh padam tuntutan sendiri yang belum dibayar (jika tersilap isi)
drop policy if exists "admin atau guru padam" on public.teacher_claims;
create policy "admin atau guru padam" on public.teacher_claims for delete to authenticated
  using ((select private.is_admin())
         or (status in ('menunggu', 'belum') and exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = (select auth.uid()))));
