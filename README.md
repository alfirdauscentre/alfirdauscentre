# Al Firdaus Centre

Sistem pengurusan pusat pengajian tahfiz dengan dua dashboard dalam satu aplikasi PWA:

- **Pihak pusat**: ringkasan harian, pelajar, peta juzuk, kehadiran, rekod hafazan (sabaq/sabqi/manzil), yuran, pengumuman, halaqah.
- **Ustaz / ustazah**: rekod kehadiran, hafazan dan peta juzuk (tanpa yuran dan pentadbiran).
- **Ibu bapa**: perkembangan hafazan anak, peta juzuk, kehadiran, yuran dan pengumuman.

Dibina untuk telefon dahulu (navigasi bawah, sasaran sentuh 44px+, boleh dipasang di skrin utama, cangkerang boleh dibuka tanpa talian). Pelanggan statik tanpa langkah pembinaan; backend ialah Supabase (Auth + Postgres + Row Level Security).

## Pautan

| Portal | Laluan |
|---|---|
| Pilihan portal | `/` |
| Pihak pusat (pentadbir, ustaz) | `/pusat/` |
| Ibu bapa | `/ibubapa/` |

Ketiga-tiganya menggunakan kod yang sama; `pusat/index.html` dan `ibubapa/index.html` hanya menetapkan `window.PORTAL`. Akaun yang dibuka di portal yang salah diarahkan ke portal yang betul. Setiap portal boleh dipasang di skrin utama sebagai aplikasi berasingan.

## Struktur

| Laluan | Fungsi |
|---|---|
| `index.html`, `css/app.css`, `js/app.js` | Aplikasi |
| `js/config.js` | URL dan kunci *publishable* Supabase |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA dan logo |
| `supabase/migrations/` | Skema pangkalan data dan polisi RLS |
| `supabase/seed_admin.sql` | Menjadikan satu akaun sebagai pentadbir |

## Persediaan

1. **Pangkalan data**: jalankan fail dalam `supabase/migrations/` mengikut tertib tarikh di SQL Editor. `20261219_init_sistem_tahfiz.sql` sudah dipasang; `20261220_peranan_ustaz.sql` (peranan ustaz, had bacaan pengumuman, tukar peranan) perlu dijalankan sekali.
2. **Pentadbir pertama**: daftar akaun di aplikasi, sahkan e-mel, kemudian jalankan `supabase/seed_admin.sql` (tukar e-mel). Peranan tidak boleh diubah oleh pengguna sendiri.
3. **Auth**: di Supabase > Authentication > URL Configuration, tetapkan *Site URL* kepada alamat aplikasi anda (cth. `https://alfirdauscentre.github.io/alfirdauscentre/`).
4. **Hos**: di GitHub, Settings > Pages > Source: **GitHub Actions**. Setiap kali anda `git push` ke `main`, aplikasi dideploy secara automatik (`.github/workflows/pages.yml`).
5. **Memautkan ibu bapa**: ibu bapa mendaftar sendiri; pentadbir membuka pelajar di tab Pelajar dan memilih ibu bapa di bahagian "Ibu bapa atau penjaga".
6. **Ustaz**: ustaz mendaftar seperti biasa, kemudian pentadbir menukar peranannya di Lagi > Pengguna dan peranan.
7. **Kemas kini aplikasi**: bila mengubah fail cangkerang, naikkan `VERSION` dalam `sw.js`.

## Keselamatan

- RLS aktif pada semua jadual. Ibu bapa hanya boleh membaca data anak yang dipautkan; pengumuman dan halaqah hanya kelihatan selepas akaun dipautkan. Ustaz hanya boleh menulis kehadiran, hafazan dan juzuk; selebihnya hanya pentadbir.
- Kunci *publishable* dalam `js/config.js` memang selamat didedahkan. **Jangan** letak kunci `service_role` atau *secret* dalam repo.
- Data Supabase tidak disimpan dalam cache service worker.
