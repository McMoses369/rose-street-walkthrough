# Tools

## watch_tiktok.sh
Lets Claude "watch" a TikTok you send: `tools/watch_tiktok.sh <tiktok-link> <out-dir>`.
It saves the caption, the spoken words (`subs.vtt`), the video, one frame every 2 seconds, and contact sheets (`sheet01.jpg`, ...) that Claude reads as images.

It needs these hosts allowed in the cloud environment's network settings (already added to the `rose-street-walkthrough` environment):
`www.tiktok.com`, `vm.tiktok.com`, `v16-webapp-prime.us.tiktok.com`, `v16m-webapp.tiktokcdn-us.com`.
TikTok sometimes serves video from a different server; if a download is refused, that server's name shows in the error and can be added the same way.
Needs `curl`, `python3` and `ffmpeg`.
