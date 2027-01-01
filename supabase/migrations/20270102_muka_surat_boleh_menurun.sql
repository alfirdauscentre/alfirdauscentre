-- Muka surat boleh menurun (cth. 604 -> 603) untuk Murajaah / bacaan ke belakang
alter table public.hafazan_records drop constraint if exists hafazan_records_page_order;
