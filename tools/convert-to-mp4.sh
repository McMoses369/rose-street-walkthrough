#!/usr/bin/env bash
# Convert a folder of your own videos to browser-friendly MP4 (H.264 + AAC). Runs only on your computer; needs ffmpeg.
# Usage: tools/convert-to-mp4.sh /path/to/videos [/path/to/output]
set -euo pipefail
IN="${1:?usage: convert-to-mp4.sh INPUT_DIR [OUTPUT_DIR]}"; OUT="${2:-$IN/mp4}"
command -v ffmpeg >/dev/null || { echo "ffmpeg not found (apt install ffmpeg / brew install ffmpeg)"; exit 1; }
mkdir -p "$OUT"
shopt -s nullglob nocaseglob
for f in "$IN"/*.{mkv,avi,wmv,flv,mov,mpg,mpeg,vob,ts,m2ts,divx,webm,mp4,m4v}; do
  o="$OUT/$(basename "${f%.*}").mp4"; [ -e "$o" ] && { echo "skip: $f"; continue; }
  echo "converting: $f"
  ffmpeg -hide_banner -loglevel warning -stats -i "$f" -map 0:v:0 -map '0:a:0?' -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p \
    -vf "scale='min(1280,iw)':-2" -c:a aac -b:a 160k -ac 2 -movflags +faststart "$o"
done
echo "Done: $OUT"
