-- Nama dan telefon penjaga disimpan terus pada rekod pelajar
-- (untuk peringatan yuran WhatsApp dan kenal pasti adik-beradik).
alter table public.students add column if not exists parent_name text;
alter table public.students add column if not exists parent_phone text;
create index if not exists students_parent_phone_idx on public.students (parent_phone) where parent_phone is not null;
