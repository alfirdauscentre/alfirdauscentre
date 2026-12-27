-- Nombor telefon dibandingkan tanpa 0 / 60 di hadapan (data import Excel kehilangan sifar pertama).
-- Lihat migrasi yang dijalankan di Supabase: private.norm_phone, private.claim_child dikemas kini,
-- no. telefon penjaga "1xxxxxxxx" dibetulkan kepada "01xxxxxxxx", dan permohonan tersekat diproses semula.
create or replace function private.norm_phone(p text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '^(60|0)+', '');
$$;
update public.students set parent_phone = '0' || parent_phone where parent_phone ~ '^1[0-9]{7,9}$';
