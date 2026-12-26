-- Guru boleh daftar muka sendiri dan imbas masuk/keluar dari telefon sendiri.
-- Muka hanya dibandingkan dengan data muka guru itu sendiri.
drop policy if exists "guru lihat muka sendiri" on public.teacher_faces;
create policy "guru lihat muka sendiri" on public.teacher_faces for select to authenticated
  using (teacher_id in (select t.id from public.teachers t where t.profile_id = (select auth.uid())));

create or replace function public.teacher_self_face(p_action text, p_data jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t record;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  row_att public.teacher_attendance;
  d jsonb; v double precision[]; best double precision; n int;
  threshold constant double precision := 0.5;
begin
  if not (select private.is_staff()) then raise exception 'permission denied: hanya guru'; end if;
  select * into t from public.teachers where profile_id = (select auth.uid()) and is_active;
  if t.id is null then
    raise exception 'akaun anda belum dipautkan kepada rekod guru. Minta pentadbir pautkan di halaman Guru';
  end if;

  if p_action = 'daftar' then
    if jsonb_typeof(p_data) <> 'array' or jsonb_array_length(p_data) not between 2 and 5 then raise exception 'sampel muka tidak sah'; end if;
    for d in select * from jsonb_array_elements(p_data) loop
      if jsonb_typeof(d) <> 'array' or jsonb_array_length(d) <> 128 then raise exception 'sampel muka tidak sah'; end if;
    end loop;
    delete from public.teacher_faces where teacher_id = t.id;
    insert into public.teacher_faces (teacher_id, descriptor, consent_at)
      select t.id, array(select x::double precision from jsonb_array_elements_text(e) x), now() from jsonb_array_elements(p_data) e;
    get diagnostics n = row_count;
    return jsonb_build_object('ok', true, 'samples', n);
  end if;

  if p_action = 'padam' then
    delete from public.teacher_faces where teacher_id = t.id;
    return jsonb_build_object('ok', true);
  end if;

  if p_action not in ('masuk', 'keluar') then raise exception 'tindakan tidak sah'; end if;
  if jsonb_typeof(p_data) <> 'array' or jsonb_array_length(p_data) <> 128 then raise exception 'data muka tidak sah'; end if;
  v := array(select x::double precision from jsonb_array_elements_text(p_data) x);

  select min(dist) into best from (
    select sqrt(sum((q.x - f.descriptor[q.i]) ^ 2)) dist
    from public.teacher_faces f cross join lateral unnest(v) with ordinality as q(x, i)
    where f.teacher_id = t.id group by f.id) s;
  if best is null then raise exception 'daftar muka anda dahulu'; end if;
  if best > threshold then return jsonb_build_object('matched', false); end if;

  select * into row_att from public.teacher_attendance where teacher_id = t.id and work_date = today;
  if p_action = 'masuk' then
    if row_att.id is not null then
      return jsonb_build_object('matched', true, 'action', 'sudah_masuk', 'at', row_att.clock_in);
    end if;
    insert into public.teacher_attendance (teacher_id, work_date, clock_in, in_distance)
      values (t.id, today, now(), best) returning * into row_att;
    return jsonb_build_object('matched', true, 'action', 'masuk', 'at', row_att.clock_in);
  end if;
  if row_att.id is null then
    return jsonb_build_object('matched', true, 'action', 'belum_masuk');
  end if;
  update public.teacher_attendance set clock_out = now(), out_distance = best where id = row_att.id returning * into row_att;
  return jsonb_build_object('matched', true, 'action', 'keluar', 'at', row_att.clock_out, 'clock_in', row_att.clock_in);
end $$;
revoke all on function public.teacher_self_face(text, jsonb) from public, anon;
grant execute on function public.teacher_self_face(text, jsonb) to authenticated;
