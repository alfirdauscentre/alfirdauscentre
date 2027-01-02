-- 1) Tong sampah rekod: salinan asal setiap rekod yang dipadam atau diubah (simpan 90 hari)
create table if not exists private.audit_log (
  id bigserial primary key,
  tbl text not null,
  op text not null,               -- DELETE / UPDATE
  row_id uuid,
  old_row jsonb not null,
  new_row jsonb,
  actor uuid,                     -- pengguna yang membuat perubahan (kosong = sistem / automatik)
  at timestamptz not null default now()
);
create index if not exists audit_log_tbl_at_idx on private.audit_log (tbl, at desc);
create index if not exists audit_log_row_idx on private.audit_log (row_id);
revoke all on private.audit_log from public, anon, authenticated;

create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := to_jsonb(old); n jsonb := case when tg_op = 'UPDATE' then to_jsonb(new) end;
begin
  if tg_op = 'UPDATE' and o = n then return new; end if;
  insert into private.audit_log (tbl, op, row_id, old_row, new_row, actor)
  values (tg_table_name, tg_op, case when o ? 'id' then (o->>'id')::uuid end, o, n, (select auth.uid()));
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['attendance','hafazan_records','fees','fee_payments','payment_notices','fee_skips',
    'students','student_classes','student_guardians','halaqah','teachers','teacher_classes',
    'teacher_attendance','teacher_claims','announcements','site_content','juz_progress'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists zz_audit on public.%I', t);
      execute format('create trigger zz_audit after update or delete on public.%I for each row execute function private.audit_row()', t);
    end if;
  end loop;
end $$;

-- Pulihkan satu rekod yang dipadam daripada tong sampah
create or replace function private.restore_audit(p_id bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare r private.audit_log; n int;
begin
  select * into r from private.audit_log where id = p_id;
  if r.id is null then return 'tiada'; end if;
  execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict do nothing', r.tbl, r.tbl) using r.old_row;
  get diagnostics n = row_count;
  return case when n = 1 then 'dipulihkan' else 'sudah wujud' end;
end $$;
revoke all on function private.restore_audit(bigint) from public, anon, authenticated;

-- 2) Salinan penuh setiap malam (simpan 14 malam)
create table if not exists private.snapshots (
  taken_on date not null,
  tbl text not null,
  rows_n int not null,
  data jsonb not null,
  primary key (taken_on, tbl)
);
revoke all on private.snapshots from public, anon, authenticated;

create or replace function private.nightly_snapshot() returns int
language plpgsql security definer set search_path = '' as $$
declare t text; d date := (now() at time zone 'Asia/Kuala_Lumpur')::date; n int; total int := 0; j jsonb;
begin
  foreach t in array array['students','student_classes','student_guardians','halaqah','attendance','hafazan_records',
    'fees','fee_payments','fee_skips','payment_notices','family_pay_links','teachers','teacher_classes','teacher_attendance',
    'teacher_claims','announcements','site_content','juz_progress','parent_link_requests','profiles'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb), count(*) from public.%I x', t) into j, n;
    insert into private.snapshots (taken_on, tbl, rows_n, data) values (d, t, n, j)
      on conflict (taken_on, tbl) do update set rows_n = excluded.rows_n, data = excluded.data;
    total := total + n;
  end loop;
  delete from private.snapshots where taken_on < d - 14;
  delete from private.audit_log where at < now() - interval '90 days';
  return total;
end $$;
revoke all on function private.nightly_snapshot() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'salinan-malam';
select cron.schedule('salinan-malam', '0 19 * * *', $$select private.nightly_snapshot()$$);  -- 3.00 pagi waktu Malaysia
