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

Seterusnya, untuk menolak perubahan secara automatik setiap minit semasa membangun,
guna skrip `autopush.sh` (Mac/Linux) atau `autopush.ps1` (Windows).
