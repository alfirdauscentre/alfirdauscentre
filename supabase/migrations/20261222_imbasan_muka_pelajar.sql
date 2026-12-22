-- Kehadiran pelajar melalui imbasan muka.
-- Hanya vektor ciri muka (128 nombor) disimpan, bukan gambar. Pendaftaran memerlukan kebenaran ibu bapa/penjaga.
-- Vektor tidak boleh dibaca oleh aplikasi: padanan dibuat di pelayan melalui student_checkin().

create table if not exists public.student_faces (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  descriptor double precision[] not null check (array_length(descriptor, 1) = 128),
  consent_at timestamptz not null,
  consent_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists student_faces_student on public.student_faces (student_id);
create index if not exists student_faces_consent_by on public.student_faces (consent_by);

alter table public.student_faces enable row level security;
create policy "staf lihat" on public.student_faces for select to authenticated using ((select private.is_staff()));
create policy "staf tambah" on public.student_faces for insert to authenticated with check ((select private.is_staff()));
create policy "staf padam" on public.student_faces for delete to authenticated using ((select private.is_staff()));

-- Lajur vektor tidak boleh dibaca dari aplikasi; hanya maklumat asas.
revoke all on public.student_faces from anon, authenticated;
grant select (id, student_id, consent_at, created_at) on public.student_faces to authenticated;
grant insert (student_id, descriptor, consent_at) on public.student_faces to authenticated;
grant delete on public.student_faces to authenticated;

-- Imbas satu muka dan tandakan hadir. p_halaqah menghadkan padanan kepada pelajar kelas itu (lebih tepat).
create or replace function public.student_checkin(descriptor double precision[], p_halaqah uuid default null, p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  day date := coalesce(p_date, (now() at time zone 'Asia/Kuala_Lumpur')::date);
  best_id uuid; best_d double precision;
  second_d double precision;
  prev text;
  nm text;
  threshold constant double precision := 0.5;
  margin constant double precision := 0.05;
begin
  if not (select private.is_staff()) then
    raise exception 'permission denied: hanya pentadbir atau ustaz boleh mengimbas';
  end if;
  if descriptor is null or array_length(descriptor, 1) <> 128 then
    raise exception 'data muka tidak sah';
  end if;
  if day > (now() at time zone 'Asia/Kuala_Lumpur')::date then
    raise exception 'tarikh tidak boleh pada masa hadapan';
  end if;

  with dist as (
    select f.student_id, sqrt(sum((d.x - f.descriptor[d.i]) ^ 2)) as dd
    from public.student_faces f
    join public.students s on s.id = f.student_id and s.status = 'aktif'
    cross join lateral unnest(student_checkin.descriptor) with ordinality as d(x, i)
    where p_halaqah is null
       or exists (select 1 from public.student_classes sc where sc.student_id = f.student_id and sc.halaqah_id = p_halaqah)
    group by f.id, f.student_id
  ), per as (
    select student_id, min(dd) as dd from dist group by student_id order by 2 limit 2
  )
  select (array_agg(student_id order by dd))[1], (array_agg(dd order by dd))[1], (array_agg(dd order by dd))[2]
    into best_id, best_d, second_d
  from per;

  if best_id is null or best_d > threshold then
    return jsonb_build_object('matched', false);
  end if;
  -- Dua pelajar terlalu serupa (cth. adik-beradik): jangan teka
  if second_d is not null and second_d - best_d < margin then
    return jsonb_build_object('matched', false, 'unsure', true);
  end if;

  select full_name into nm from public.students where id = best_id;
  select status into prev from public.attendance where student_id = best_id and attended_on = day;

  insert into public.attendance (student_id, attended_on, status)
  values (best_id, day, 'hadir')
  on conflict (student_id, attended_on) do update
    set status = case when public.attendance.status = 'lewat' then 'lewat' else 'hadir' end;

  return jsonb_build_object('matched', true, 'student_id', best_id, 'name', nm, 'date', day,
    'already', coalesce(prev in ('hadir', 'lewat'), false), 'distance', round(best_d::numeric, 3));
end
$$;

revoke all on function public.student_checkin(double precision[], uuid, date) from public, anon;
grant execute on function public.student_checkin(double precision[], uuid, date) to authenticated;
