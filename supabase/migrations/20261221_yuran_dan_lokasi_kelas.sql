-- Yuran bulanan, yuran pendaftaran dan lokasi bagi setiap kelas.
alter table public.halaqah
  add column if not exists monthly_fee numeric(10,2) check (monthly_fee >= 0),
  add column if not exists registration_fee numeric(10,2) check (registration_fee >= 0),
  add column if not exists location text;
