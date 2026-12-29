-- Bayaran online melalui Bayarcash (menggantikan ToyyibPay).
-- bill_code kini menyimpan order_number Bayarcash; pay_url untuk guna semula pautan yang sama.
alter table public.fee_payments
  add column if not exists provider text not null default 'toyyibpay',
  add column if not exists channel integer,
  add column if not exists pay_url text;
alter table public.fee_payments alter column provider set default 'bayarcash';
create unique index if not exists fee_payments_bill_code_key on public.fee_payments (bill_code) where bill_code is not null;
-- Bayaran ToyyibPay lama yang belum selesai tidak lagi boleh diteruskan
update public.fee_payments set status = 'failed' where provider = 'toyyibpay' and status = 'pending';
