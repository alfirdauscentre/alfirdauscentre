# Cara push ke GitHub

Jalankan dalam folder ini (selepas `gh auth login` atau log masuk Git):

```bash
git init -b main
git add .
git commit -m "Sistem pengurusan Al Firdaus Centre"
git remote add origin https://github.com/alfirdauscentre/alfirdauscentre.git
git pull origin main --allow-unrelated-histories --no-edit   # jika repo sudah ada fail
git push -u origin main
```

Setiap push ke `main` terus dideploy kepada pengguna. Untuk menolak perubahan secara automatik
setiap minit semasa membangun, kerja di cawangan lain dan guna `autopush.sh` (Mac/Linux) atau
`autopush.ps1` (Windows); skrip itu enggan berjalan di `main`:

```bash
git switch -c dev
./autopush.sh
```

Bila sudah siap diuji, gabungkan `dev` ke `main` untuk deploy.
