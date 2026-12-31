-- Bayaran QR DuitNow statik: ibu bapa hantar notis bayaran (dengan resit pilihan),
-- pentadbir sahkan dengan satu tekan -> yuran ditanda dibayar (pindahan).
create table if not exists public.payment_notices (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  fee_ids uuid[] not null,
  amount numeric(10,2) not null check (amount >= 0),
  paid_on date not null,
  reference text,
  receipt_path text,
  status text not null default 'menunggu' check (status in ('menunggu','disahkan','ditolak')),
  admin_note text,
  decided_at timestamptz,
  decided_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists payment_notices_status_idx on public.payment_notices (status, created_at desc);
create index if not exists payment_notices_guardian_idx on public.payment_notices (guardian_id, created_at desc);
alter table public.payment_notices enable row level security;
drop policy if exists "penjaga lihat notis sendiri" on public.payment_notices;
create policy "penjaga lihat notis sendiri" on public.payment_notices for select to authenticated
  using (guardian_id = (select auth.uid()) or (select private.is_admin()));
grant select on public.payment_notices to authenticated;

-- Resit (gambar) dalam storan peribadi: ibu bapa muat naik ke folder sendiri, pentadbir boleh lihat
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resit', 'resit', false, 5242880, array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do nothing;
drop policy if exists "resit penjaga muat naik" on storage.objects;
create policy "resit penjaga muat naik" on storage.objects for insert to authenticated
  with check (bucket_id = 'resit' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "resit lihat" on storage.objects;
create policy "resit lihat" on storage.objects for select to authenticated
  using (bucket_id = 'resit' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));

create or replace function public.submit_payment_notice(p_fee_ids uuid[], p_paid_on date, p_reference text, p_receipt_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); n int; amt numeric; nid uuid;
begin
  if uid is null then raise exception 'sila log masuk'; end if;
  if p_fee_ids is null or array_length(p_fee_ids, 1) is null or array_length(p_fee_ids, 1) > 24 then raise exception 'pilih yuran yang dibayar'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Asia/Kuala_Lumpur')::date + 1 then raise exception 'tarikh bayar tidak sah'; end if;
  select count(*), coalesce(sum(f.amount), 0) into n, amt from public.fees f
    where f.id = any(p_fee_ids) and f.status = 'belum_bayar'
      and exists (select 1 from public.student_guardians g where g.student_id = f.student_id and g.guardian_id = uid);
  if n <> array_length(p_fee_ids, 1) then raise exception 'sebahagian yuran sudah dibayar atau bukan yuran anak anda. Sila muat semula halaman'; end if;
  if exists (select 1 from public.payment_notices p where p.status = 'menunggu' and p.fee_ids && p_fee_ids) then
    raise exception 'notis bayaran untuk yuran ini sedang menunggu pengesahan pusat';
  end if;
  if p_receipt_path is not null and split_part(p_receipt_path, '/', 1) <> uid::text then raise exception 'resit tidak sah'; end if;
  insert into public.payment_notices (guardian_id, fee_ids, amount, paid_on, reference, receipt_path)
    values (uid, p_fee_ids, amt, p_paid_on, nullif(left(trim(coalesce(p_reference, '')), 60), ''), p_receipt_path) returning id into nid;
  return nid;
end $$;

create or replace function public.decide_payment_notice(p_id uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.payment_notices; n int;
begin
  if not (select private.is_admin()) then raise exception 'permission denied'; end if;
  select * into r from public.payment_notices where id = p_id for update;
  if r.id is null then raise exception 'notis tidak ditemui'; end if;
  if r.status <> 'menunggu' then raise exception 'notis ini sudah diproses'; end if;
  if p_approve then
    update public.fees set status = 'dibayar', paid_on = r.paid_on, paid_via = 'pindahan',
      reference = coalesce('QR ' || r.reference, 'QR DuitNow')
      where id = any(r.fee_ids) and status <> 'dibayar';
    get diagnostics n = row_count;
  end if;
  update public.payment_notices set status = case when p_approve then 'disahkan' else 'ditolak' end,
    admin_note = nullif(left(trim(coalesce(p_note, '')), 200), ''), decided_at = now(), decided_by = (select auth.uid())
    where id = p_id;
  return jsonb_build_object('ok', true, 'fees', coalesce(n, 0));
end $$;

revoke all on function public.submit_payment_notice(uuid[], date, text, text) from public, anon;
revoke all on function public.decide_payment_notice(uuid, boolean, text) from public, anon;
grant execute on function public.submit_payment_notice(uuid[], date, text, text) to authenticated;
grant execute on function public.decide_payment_notice(uuid, boolean, text) to authenticated;
