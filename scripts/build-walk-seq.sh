#!/usr/bin/env bash
# Join the 6 walkthrough clips into one scroll sequence (shared frames dropped):
# 121 + 5 x 120 = 721 frames. Desktop d/ 1600w, mobile m/ 3:4 centre crop at 720w.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; SRC="$ROOT/assets-src/white"; OUT="$ROOT/site/public/seq/walk"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
rm -rf "$OUT"; mkdir -p "$OUT/d" "$OUT/m" "$TMP/all"
n=0; first=1
for c in v-a v-b v-c-up v-d v-e v-f; do
  rm -rf "$TMP/c"; mkdir "$TMP/c"
  ffmpeg -loglevel error -i "$SRC/$c.mp4" -vf "scale=1920:1080:flags=lanczos,fps=24" "$TMP/c/%04d.png"
  files=("$TMP"/c/*.png); [ $first -eq 0 ] && files=("${files[@]:1}"); first=0
  for f in "${files[@]}"; do n=$((n+1)); mv "$f" "$TMP/all/$(printf %04d $n).png"; done
done
echo "frames: $n"
ffmpeg -loglevel error -i "$TMP/all/%04d.png" -vf "scale=1600:-1:flags=lanczos" -c:v libwebp -quality 62 -start_number 1 "$OUT/d/%03d.webp"
ffmpeg -loglevel error -i "$TMP/all/%04d.png" -vf "crop=810:1080:555:0,scale=720:-1:flags=lanczos" -c:v libwebp -quality 66 -start_number 1 "$OUT/m/%03d.webp"
du -sh "$OUT/d" "$OUT/m"
