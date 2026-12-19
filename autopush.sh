#!/bin/bash
# Commit dan push setiap kali ada perubahan (semak setiap 60 saat). Henti dengan Ctrl+C.
while true; do
  if [ -n "$(git status --porcelain)" ]; then
    git add -A
    git commit -m "Auto commit $(date '+%Y-%m-%d %H:%M:%S')"
    git push
  fi
  sleep 60
done
