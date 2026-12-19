#!/bin/bash
# Commit dan push setiap kali ada perubahan (semak setiap 60 saat). Henti dengan Ctrl+C.
# Setiap push ke "main" terus dideploy kepada pengguna, jadi skrip ini enggan berjalan di "main".
# Guna cawangan kerja:  git switch -c dev   kemudian gabungkan ke main bila sudah siap diuji.
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "main" ]; then
  echo "Anda di cawangan main. Tukar ke cawangan kerja dahulu: git switch -c dev"
  exit 1
fi
while true; do
  if [ -n "$(git status --porcelain)" ]; then
    git add -A
    git commit -m "Auto commit $(date '+%Y-%m-%d %H:%M:%S')"
    git push -u origin "$branch"
  fi
  sleep 60
done
