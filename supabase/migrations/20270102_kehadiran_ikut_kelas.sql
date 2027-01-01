-- Kehadiran ikut kelas: lajur attendance.halaqah_id, unik (student_id, attended_on, halaqah_id) nulls not distinct.
-- Rekod lama diisi dengan kelas yang berjadual pada hari itu. tahfiz_auto_absent dikemas kini. student_checkin dipadam.
alter table public.attendance add column if not exists halaqah_id uuid references public.halaqah(id) on delete set null;
create index if not exists attendance_halaqah_idx on public.attendance (halaqah_id, attended_on);
alter table public.attendance drop constraint if exists attendance_student_id_attended_on_key;
create unique index if not exists attendance_student_day_class_key on public.attendance (student_id, attended_on, halaqah_id) nulls not distinct;
