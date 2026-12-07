# My discs

The disc player reads files from this device only. Nothing here is uploaded, and video files in this folder are gitignored.

Ways to load a disc:

1. In the room, use the disc player and **Load disc**. Pick one or many files from the phone's Files app or from the computer.
2. In desktop Chrome or Edge, **Folder** uses the File System Access API. The folder is remembered on this device (IndexedDB). Next visit, the discs show up again if the browser still grants permission.
3. When you run the site on your own computer, list filenames in `index.json` and put the files beside it:

```json
{ "files": ["movie.mp4"] }
```

Browsers play MP4 (H.264/AAC), WebM, and common audio files. MKV and AVI usually will not. `tools/convert-videos.sh` remakes a folder as MP4 on your machine.
