-- Yuran bulanan yang dipadam oleh pentadbir direkod supaya penjanaan automatik tidak menciptanya semula.
create table if not exists public.fee_skips (
  student_id uuid not null references public.students(id) on delete cascade,
  period date not null,
  created_at timestamptz not null default now(),
  primary key (student_id, period)
);
alter table public.fee_skips enable row level security;
drop policy if exists "admin lihat langkau" on public.fee_skips;
create policy "admin lihat langkau" on public.fee_skips for select to authenticated using ((select private.is_admin()));
drop policy if exists "admin padam langkau" on public.fee_skips;
create policy "admin padam langkau" on public.fee_skips for delete to authenticated using ((select private.is_admin()));
grant select, delete on public.fee_skips to authenticated;
create or replace function private.fee_deleted_skip() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.fee_type = 'bulanan' then
    insert into public.fee_skips (student_id, period) values (old.student_id, old.period) on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists fees_deleted_skip on public.fees;
create trigger fees_deleted_skip after delete on public.fees for each row execute function private.fee_deleted_skip();
-- 31 Dis 2026: 95 yuran Disember yang dijana automatik secara silap dipadam (direkod dalam fee_skips).
