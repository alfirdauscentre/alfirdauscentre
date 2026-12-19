# Commit dan push setiap kali ada perubahan (semak setiap 60 saat). Henti dengan Ctrl+C.
while ($true) {
  if (git status --porcelain) {
    git add -A
    git commit -m "Auto commit $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    git push
  }
  Start-Sleep -Seconds 60
}
