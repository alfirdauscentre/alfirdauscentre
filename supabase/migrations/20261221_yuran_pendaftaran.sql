-- Yuran pendaftaran (sekali sahaja) disimpan dalam jadual fees bersama yuran bulanan,
-- dibezakan oleh fee_type. Diskaun dan catatan disimpan supaya ada rekod sebab diskaun.
alter table public.fees
  add column if not exists fee_type text not null default 'bulanan' check (fee_type in ('bulanan', 'pendaftaran')),
  add column if not exists discount numeric(10,2) not null default 0 check (discount >= 0),
  add column if not exists note text;

-- Satu yuran bulanan sebulan, dan satu yuran pendaftaran bagi setiap pelajar
alter table public.fees drop constraint if exists fees_student_id_period_key;
create unique index if not exists fees_monthly_unique on public.fees (student_id, period) where fee_type = 'bulanan';
create unique index if not exists fees_registration_unique on public.fees (student_id) where fee_type = 'pendaftaran';
