-- 1) Kiosk guru: dua slot imbasan, "masuk" dan "keluar" (p_mode). Tanpa p_mode = cara lama (automatik).
-- 2) Jantina guru: L = Ustaz, P = Ustazah.
alter table public.teachers add column if not exists gender text check (gender in ('L', 'P'));
update public.teachers set gender = 'P' where gender is null and full_name ~* '^\s*ustazah\M';
update public.teachers set gender = 'L' where gender is null and full_name ~* '^\s*ustaz\M';

drop function if exists public.teacher_clock(double precision[]);
create or replace function public.teacher_clock(descriptor double precision[], p_mode text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
  if p_mode is not null and p_mode not in ('masuk', 'keluar') then
    raise exception 'mod imbasan tidak sah';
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

  -- Slot IMBAS MASUK
  if p_mode = 'masuk' then
    if row_att.id is not null then
      return jsonb_build_object('matched', true, 'action', 'sudah_masuk', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_in);
    end if;
    insert into public.teacher_attendance (teacher_id, work_date, clock_in, in_distance)
    values (best_teacher, today, now(), best_dist) returning * into row_att;
    return jsonb_build_object('matched', true, 'action', 'masuk', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_in);
  end if;

  -- Slot IMBAS KELUAR
  if p_mode = 'keluar' then
    if row_att.id is null then
      return jsonb_build_object('matched', true, 'action', 'belum_masuk', 'name', t.full_name, 'gender', t.gender);
    end if;
    if row_att.clock_out is not null and now() - row_att.clock_out < interval '2 minutes' then
      return jsonb_build_object('matched', true, 'action', 'sudah_keluar', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_out);
    end if;
    update public.teacher_attendance set clock_out = now(), out_distance = best_dist
    where id = row_att.id returning * into row_att;
    return jsonb_build_object('matched', true, 'action', 'keluar', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_out,
      'clock_in', row_att.clock_in);
  end if;

  -- Tanpa mod (cara lama): imbasan pertama masuk, seterusnya keluar
  if row_att.id is null then
    insert into public.teacher_attendance (teacher_id, work_date, clock_in, in_distance)
    values (best_teacher, today, now(), best_dist) returning * into row_att;
    return jsonb_build_object('matched', true, 'action', 'masuk', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_in);
  end if;
  if now() - coalesce(row_att.clock_out, row_att.clock_in) < interval '2 minutes' then
    return jsonb_build_object('matched', true, 'action', 'sudah', 'name', t.full_name, 'gender', t.gender,
      'at', coalesce(row_att.clock_out, row_att.clock_in));
  end if;
  update public.teacher_attendance set clock_out = now(), out_distance = best_dist
  where id = row_att.id returning * into row_att;
  return jsonb_build_object('matched', true, 'action', 'keluar', 'name', t.full_name, 'gender', t.gender, 'at', row_att.clock_out,
    'clock_in', row_att.clock_in);
end $$;
revoke all on function public.teacher_clock(double precision[], text) from public, anon;
grant execute on function public.teacher_clock(double precision[], text) to authenticated;
