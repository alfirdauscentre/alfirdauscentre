# Commit dan push setiap kali ada perubahan (semak setiap 60 saat). Henti dengan Ctrl+C.
# Setiap push ke "main" terus dideploy kepada pengguna, jadi skrip ini enggan berjalan di "main".
# Guna cawangan kerja:  git switch -c dev   kemudian gabungkan ke main bila sudah siap diuji.
$branch = git rev-parse --abbrev-ref HEAD
if ($branch -eq 'main') {
  Write-Host "Anda di cawangan main. Tukar ke cawangan kerja dahulu: git switch -c dev"
  exit 1
}
while ($true) {
  if (git status --porcelain) {
    git add -A
    git commit -m "Auto commit $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    git push -u origin $branch
  }
  Start-Sleep -Seconds 60
}
