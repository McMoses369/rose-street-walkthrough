# Convert a folder of your own videos to browser-friendly MP4 (H.264 video + AAC audio).
# Runs only on your PC. Needs ffmpeg (winget install Gyan.FFmpeg).
# Usage:  powershell -ExecutionPolicy Bypass -File tools\convert-to-mp4.ps1 "C:\Users\me\Videos\Movies" [-OutDir "D:\RoseStreetDiscs"]
param([Parameter(Mandatory = $true)][string]$InDir, [string]$OutDir = "")
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Error "ffmpeg not found. Install it first: winget install Gyan.FFmpeg"; exit 1 }
if ($OutDir -eq "") { $OutDir = Join-Path $InDir "mp4" }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$exts = @('.mkv', '.avi', '.wmv', '.flv', '.mov', '.mpg', '.mpeg', '.vob', '.ts', '.m2ts', '.divx', '.webm', '.mp4', '.m4v')
Get-ChildItem -Path $InDir -File | Where-Object { $exts -contains $_.Extension.ToLower() } | ForEach-Object {
  $out = Join-Path $OutDir ($_.BaseName + ".mp4")
  if (Test-Path $out) { Write-Host "skip (already done): $($_.Name)"; return }
  Write-Host "converting: $($_.Name)"
  # -movflags +faststart lets the video start playing before it has fully loaded
  ffmpeg -hide_banner -loglevel warning -stats -i $_.FullName -map 0:v:0 -map 0:a:0? -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p -vf "scale='min(1280,iw)':-2" -c:a aac -b:a 160k -ac 2 -movflags +faststart $out
}
Write-Host "Done. Your MP4s are in $OutDir — load them with 'Load disc' or put them in my-discs/ or channels/my-videos/."
