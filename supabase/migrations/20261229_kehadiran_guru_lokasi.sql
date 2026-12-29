-- Kehadiran guru dengan satu butang + semakan lokasi GPS (imbasan muka kekal sebagai pilihan kedua).
-- Lokasi pusat disimpan dalam site_content 'tetapan': centre_lat, centre_lng, centre_radius (meter).
alter table public.teacher_attendance
  add column if not exists in_method text,
  add column if not exists out_method text,
  add column if not exists in_geo_m numeric,
  add column if not exists out_geo_m numeric;

create or replace function private.geo_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 6371000 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)));
$$;

drop function if exists public.teacher_self_clock(text);
create or replace function public.teacher_self_clock(p_action text, p_lat double precision default null,
  p_lng double precision default null, p_acc double precision default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t record; row_att public.teacher_attendance;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  cfg jsonb; clat double precision; clng double precision; rad double precision; dist double precision;
begin
  if not (select private.is_staff()) then raise exception 'permission denied: hanya guru'; end if;
  select * into t from public.teachers where profile_id = (select auth.uid()) and is_active;
  if t.id is null then
    raise exception 'akaun anda belum dipautkan kepada rekod guru. Minta pentadbir pautkan di halaman Guru';
  end if;
  if p_action not in ('masuk', 'keluar') then raise exception 'tindakan tidak sah'; end if;

  select data into cfg from public.site_content where key = 'tetapan';
  clat := nullif(cfg->>'centre_lat', '')::double precision;
  clng := nullif(cfg->>'centre_lng', '')::double precision;
  rad := coalesce(nullif(cfg->>'centre_radius', '')::double precision, 150);
  if clat is not null and clng is not null then
    if p_lat is null or p_lng is null then
      return jsonb_build_object('ok', false, 'reason', 'tiada_lokasi');
    end if;
    if coalesce(p_acc, 0) > 500 then
      return jsonb_build_object('ok', false, 'reason', 'kurang_tepat', 'accuracy', round(p_acc));
    end if;
    dist := private.geo_m(clat, clng, p_lat, p_lng);
    if dist > rad + least(coalesce(p_acc, 0), 100) then
      return jsonb_build_object('ok', false, 'reason', 'jauh', 'distance', round(dist), 'radius', round(rad));
    end if;
  end if;

  select * into row_att from public.teacher_attendance where teacher_id = t.id and work_date = today;
  if p_action = 'masuk' then
    if row_att.id is not null then
      return jsonb_build_object('ok', true, 'action', 'sudah', 'at', row_att.clock_in, 'clock_out', row_att.clock_out);
    end if;
    insert into public.teacher_attendance (teacher_id, work_date, clock_in, in_method, in_geo_m)
      values (t.id, today, now(), case when dist is null then 'tanpa_lokasi' else 'lokasi' end, round(dist::numeric))
      returning * into row_att;
    return jsonb_build_object('ok', true, 'action', 'masuk', 'at', row_att.clock_in, 'distance', round(dist));
  end if;
  if row_att.id is null then raise exception 'sahkan kehadiran (masuk) dahulu'; end if;
  update public.teacher_attendance set clock_out = now(), out_method = case when dist is null then 'tanpa_lokasi' else 'lokasi' end,
    out_geo_m = round(dist::numeric) where id = row_att.id returning * into row_att;
  return jsonb_build_object('ok', true, 'action', 'keluar', 'at', row_att.clock_out, 'clock_in', row_att.clock_in, 'distance', round(dist));
end $$;
revoke all on function public.teacher_self_clock(text, double precision, double precision, double precision) from public, anon;
grant execute on function public.teacher_self_clock(text, double precision, double precision, double precision) to authenticated;
