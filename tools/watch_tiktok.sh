#!/usr/bin/env bash
# watch_tiktok.sh <tiktok-url> <out-dir>
# Downloads a TikTok's caption text, spoken-word subtitles and video, then pulls frames
# (one every 2 s) and tiles them into contact sheets so Claude can "watch" it.
set -euo pipefail
URL="$1"; OUT="$2"; mkdir -p "$OUT"; cd "$OUT"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
curl -sSL -c jar.txt -b jar.txt -A "$UA" "$URL" -o page.html
python3 -I - page.html > info.txt <<'PY'
import sys,re,json
s=open(sys.argv[1],encoding='utf-8',errors='ignore').read()
d=json.loads(re.search(r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>',s,re.S).group(1))
it=d['__DEFAULT_SCOPE__']['webapp.video-detail']['itemInfo']['itemStruct']; v=it['video']
print('AUTHOR', it['author']['uniqueId']); print('DESC', it['desc']); print('DURATION', v.get('duration'))
print('VIDEO', v.get('playAddr') or v.get('downloadAddr'))
for sub in v.get('subtitleInfos') or []:
    if sub.get('LanguageCodeName','').startswith('eng'): print('SUBS', sub['Url']); break
PY
grep -E '^(AUTHOR|DESC|DURATION)' info.txt
SUBS=$(grep '^SUBS' info.txt | cut -d' ' -f2- || true); VID=$(grep '^VIDEO' info.txt | cut -d' ' -f2-)
[ -n "$SUBS" ] && curl -sS -b jar.txt -A "$UA" -e "https://www.tiktok.com/" "$SUBS" -o subs.vtt && echo "subtitles: $OUT/subs.vtt"
curl -sS -b jar.txt -A "$UA" -e "https://www.tiktok.com/" "$VID" -o video.mp4 && echo "video: $(du -h video.mp4 | cut -f1)"
mkdir -p frames && ffmpeg -loglevel error -y -i video.mp4 -vf "fps=1/2,scale=360:-1" frames/f%03d.jpg
ffmpeg -loglevel error -y -pattern_type glob -i 'frames/f*.jpg' -vf "tile=6x2:padding=4" sheet%02d.jpg
ls sheet*.jpg
