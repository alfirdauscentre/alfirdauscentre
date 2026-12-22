-- Galeri halaman iklan: benarkan video pendek (maks 25MB) selain gambar dalam baldi 'iklan'.
update storage.buckets
   set file_size_limit = 26214400,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
 where id = 'iklan';
