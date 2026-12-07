#!/bin/sh
# Remake a folder of your own videos as MP4 (H.264 + AAC) for the Rose Street disc player.
# Files stay on this computer. Nothing is uploaded.
# Usage: tools/convert-videos.sh /path/to/your/videos [output-folder]
set -e
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg is not installed. Install it, then run this again." >&2
  exit 1
fi
in="${1:-}"
out="${2:-${in%/}-mp4}"
if [ -z "$in" ] || [ ! -d "$in" ]; then
  echo "Usage: tools/convert-videos.sh /path/to/your/videos [output-folder]" >&2
  exit 1
fi
mkdir -p "$out"
find "$in" -type f \( -iname '*.mkv' -o -iname '*.avi' -o -iname '*.wmv' -o -iname '*.mov' -o -iname '*.flv' -o -iname '*.m4v' -o -iname '*.mp4' -o -iname '*.webm' \) | while IFS= read -r f; do
  base=$(basename "$f")
  stem=${base%.*}
  echo "Converting $base"
  ffmpeg -y -i "$f" -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 160k -movflags +faststart "$out/$stem.mp4"
done
echo "Done. MP4 files are in $out"
