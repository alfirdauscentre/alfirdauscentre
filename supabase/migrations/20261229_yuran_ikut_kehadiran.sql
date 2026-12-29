-- Yuran bulanan tidak dikenakan jika pelajar tidak hadir langsung dalam bulan itu.
-- Berkuat kuasa mulai Januari 2027. Yuran bulan yang tiada rekod "hadir" berstatus
-- 'tiada_kehadiran' (tidak dikira sebagai tunggakan). Sebaik pelajar hadir sekali,
-- yuran bulan itu bertukar kepada 'belum_bayar' secara automatik, dan sebaliknya
-- jika kehadiran itu dipadam. Yuran yang sudah dibayar tidak diubah.
alter table public.fees drop constraint if exists fees_status_check;
alter table public.fees add constraint fees_status_check check (status = any (array['belum_bayar','dibayar','tiada_kehadiran']));

create or replace function private.fee_rule_start() returns date language sql immutable set search_path = '' as $$ select date '2027-01-01' $$;

create or replace function private.sync_fee_attendance(p_student uuid, p_month date)
returns void language plpgsql security definer set search_path = '' as $$
declare m date := date_trunc('month', p_month)::date; ada boolean;
begin
  if p_student is null or p_month is null or m < private.fee_rule_start() then return; end if;
  select exists (select 1 from public.attendance a where a.student_id = p_student and a.status = 'hadir'
                 and a.attended_on >= m and a.attended_on < (m + interval '1 month')) into ada;
  update public.fees f set status = case when ada then 'belum_bayar' else 'tiada_kehadiran' end
   where f.student_id = p_student and f.period = m and f.fee_type = 'bulanan'
     and f.status in ('belum_bayar', 'tiada_kehadiran')
     and f.status <> case when ada then 'belum_bayar' else 'tiada_kehadiran' end;
end $$;

create or replace function private.attendance_fee_trigger() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform private.sync_fee_attendance(old.student_id, old.attended_on); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform private.sync_fee_attendance(new.student_id, new.attended_on); end if;
  return null;
end $$;
drop trigger if exists attendance_fee_sync on public.attendance;
create trigger attendance_fee_sync after insert or update of status, attended_on, student_id or delete on public.attendance
  for each row execute function private.attendance_fee_trigger();

-- Yuran baharu / diubah kembali ke "belum bayar": ikut kehadiran bulan itu
create or replace function private.fee_attendance_check() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.fee_type = 'bulanan' and new.period >= private.fee_rule_start() and new.status in ('belum_bayar', 'tiada_kehadiran') then
    new.status := case when exists (select 1 from public.attendance a where a.student_id = new.student_id and a.status = 'hadir'
                        and a.attended_on >= new.period and a.attended_on < (new.period + interval '1 month'))
                  then 'belum_bayar' else 'tiada_kehadiran' end;
  end if;
  return new;
end $$;
drop trigger if exists fees_attendance_check on public.fees;
create trigger fees_attendance_check before insert or update of status, period, student_id, fee_type on public.fees
  for each row execute function private.fee_attendance_check();

revoke all on function private.sync_fee_attendance(uuid, date) from public, anon, authenticated;

-- Kemas kini yuran sedia ada mulai Januari 2027
update public.fees set status = status where fee_type = 'bulanan' and period >= date '2027-01-01' and status in ('belum_bayar', 'tiada_kehadiran');
