-- Bayaran yuran online melalui ToyyibPay (FPX).
-- Bil dicipta dan disahkan oleh Edge Function (kunci rahsia ToyyibPay hanya di pelayan).
-- Yuran ditanda "dibayar" hanya selepas pelayan menyemak status bil terus dengan ToyyibPay.

alter table public.fees add column if not exists paid_via text check (paid_via in ('tunai', 'online'));

create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  payer_id uuid references public.profiles(id) on delete set null,
  fee_ids uuid[] not null check (array_length(fee_ids, 1) between 1 and 24),
  amount numeric(10,2) not null check (amount > 0),
  bill_code text unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  refno text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists fee_payments_payer on public.fee_payments (payer_id, created_at desc);

alter table public.fee_payments enable row level security;
-- Ibu bapa nampak bayaran sendiri; pentadbir nampak semua. Tiada tulis dari aplikasi (Edge Function guna service role).
create policy "pembayar atau admin lihat" on public.fee_payments for select to authenticated
  using (payer_id = (select auth.uid()) or (select private.is_admin()));
revoke all on public.fee_payments from anon, authenticated;
grant select on public.fee_payments to authenticated;

-- Tetapan awam: hidupkan/matikan butang bayar online (diubah oleh pentadbir).
insert into public.site_content (key, data) values ('tetapan', '{"online_pay": false}'::jsonb)
on conflict (key) do nothing;
