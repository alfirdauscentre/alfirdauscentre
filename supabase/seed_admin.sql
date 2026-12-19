-- Jadikan satu akaun sebagai pentadbir pusat.
-- 1) Daftar akaun biasa di aplikasi (pilih "Daftar ibu bapa") dan sahkan e-mel.
-- 2) Jalankan di Supabase > SQL Editor, tukar e-mel di bawah.
update public.profiles
set role = 'admin'
where email = 'GANTI-DENGAN-EMEL-ANDA@contoh.com';
