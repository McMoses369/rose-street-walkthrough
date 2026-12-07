# my-discs/ — your own movies for the disc player (never committed)

Only used when you run the site from your own PC. Put your MP4 / WebM / MP3 files here, then start a simple server in the repo folder:

```
python -m http.server 8000
```

and open http://localhost:8000. The disc case lists everything in this folder. A picture with the same name (e.g. `Christmas 1998.jpg` next to `Christmas 1998.mp4`) becomes the disc cover.

Everything here except this README is ignored by git, so nothing is uploaded.
Other ways to load discs, from any device: **Load disc** (file picker — works on iPhone with the Files app) or, in desktop Chrome/Edge, **Pick my movie folder** (remembered on that computer).

Files that won't play (MKV, AVI…): convert them with `tools/convert-to-mp4.ps1` (Windows) or `tools/convert-to-mp4.sh`.
