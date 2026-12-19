-- Kehadiran guru melalui imbasan muka (mod kiosk).
-- Privasi: gambar muka TIDAK disimpan. Hanya vektor ciri muka (128 nombor) disimpan,
-- hanya boleh dibaca oleh pentadbir, dan padanan dibuat di pelayan (fungsi teacher_clock).
-- Masa masuk/keluar diambil daripada jam pelayan, bukan jam peranti.

-- Peranan baharu 'kiosk': akaun peranti yang hanya boleh mengimbas muka guru.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'ustaz', 'penjaga', 'kiosk'));

create or replace function public.set_user_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'permission denied: hanya pentadbir boleh menukar peranan';
  end if;
  if new_role not in ('admin', 'ustaz', 'penjaga', 'kiosk') then
    raise exception 'peranan tidak sah: %', new_role;
  end if;
  if target = (select auth.uid()) then
    raise exception 'permission denied: anda tidak boleh menukar peranan sendiri';
  end if;
  update public.profiles set role = new_role where id = target;
end
$$;

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  start_time time not null default '08:00',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.teacher_faces (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  descriptor float8[] not null check (array_length(descriptor, 1) = 128),
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index teacher_faces_teacher_idx on public.teacher_faces (teacher_id);

create table public.teacher_attendance (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  work_date date not null,
  clock_in timestamptz not null,
  clock_out timestamptz,
  in_distance real,
  out_distance real,
  unique (teacher_id, work_date)
);
create index teacher_attendance_date_idx on public.teacher_attendance (work_date);

alter table public.teachers enable row level security;
alter table public.teacher_faces enable row level security;
alter table public.teacher_attendance enable row level security;

-- Hanya pentadbir mengurus guru, data muka dan rekod kehadiran guru
do $$
declare t text;
begin
  foreach t in array array['teachers', 'teacher_faces', 'teacher_attendance'] loop
    execute format('create policy "admin lihat" on public.%I for select to authenticated using (private.is_admin())', t);
    execute format('create policy "admin tambah" on public.%I for insert to authenticated with check (private.is_admin())', t);
    execute format('create policy "admin kemas kini" on public.%I for update to authenticated using (private.is_admin()) with check (private.is_admin())', t);
    execute format('create policy "admin padam" on public.%I for delete to authenticated using (private.is_admin())', t);
  end loop;
end
$$;

revoke all on public.teachers, public.teacher_faces, public.teacher_attendance from anon, authenticated;
grant select, insert, update, delete on public.teachers, public.teacher_faces, public.teacher_attendance to authenticated;

-- Imbas muka: padankan di pelayan, rekod masuk (kali pertama hari ini) atau keluar (seterusnya).
-- Boleh dipanggil oleh pentadbir atau akaun kiosk sahaja. Data muka tidak dikembalikan.
create function public.teacher_clock(descriptor float8[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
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

  -- Elak rekod berganda: imbasan dalam 2 minit selepas rekod terakhir diabaikan
  if now() - coalesce(row_att.clock_out, row_att.clock_in) < interval '2 minutes' then
    return jsonb_build_object('matched', true, 'action', 'sudah', 'name', t.full_name,
      'at', coalesce(row_att.clock_out, row_att.clock_in));
  end if;

  update public.teacher_attendance set clock_out = now(), out_distance = best_dist
  where id = row_att.id returning * into row_att;
  return jsonb_build_object('matched', true, 'action', 'keluar', 'name', t.full_name, 'at', row_att.clock_out,
    'clock_in', row_att.clock_in);
end
$$;
revoke execute on function public.teacher_clock(float8[]) from public, anon;
grant execute on function public.teacher_clock(float8[]) to authenticated;
