# My tapes

Video files in this folder are yours. They are not part of the site and should not be committed.

1. Copy a file you have the right to play into this folder. Browsers play MP4 (H.264 + AAC) and WebM reliably.
2. Add its filename to `index.json`:

```json
{ "files": ["evening.mp4"] }
```

3. Reload, pick up the remote, and tune to channel 14.

The folder is listed in `.gitignore` except this note and `index.json`. Channel 14 is the `file` source. If a file will not play, the TV says so. `tools/convert-videos.sh` can remux a folder to MP4 on your own computer.
