-- Kaedah bayaran yuran: tunai, pindahan (bank / DuitNow QR), online (Bayarcash)
alter table public.fees drop constraint if exists fees_paid_via_check;
alter table public.fees add constraint fees_paid_via_check check (paid_via = any (array['tunai','pindahan','online']));
