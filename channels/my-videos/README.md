# Your own TV videos (stay on your PC, never committed)

Put video files you own here, for example Papa's Andy Griffith Show episodes and cartoons:

```
channels/my-videos/andy-griffith/   ← episodes for channel 4
channels/my-videos/cartoons/        ← cartoons for channel 5
```

Everything in this folder except this README is ignored by git (see `.gitignore`), so nothing here is uploaded to GitHub.

* When you run the site from your own PC (`python -m http.server` in the repo folder), the TV finds the files in those folders by itself.
* On GitHub Pages the folders are empty, so those channels fall back to the Internet Archive and then to the built-in channel. To list files by hand, make `channels/my-videos/andy-griffith.json` like `["andy-griffith/episode-01.mp4", "andy-griffith/episode-02.mp4"]`.
* Browsers play **MP4 (H.264 + AAC)** and **WebM**. MKV/AVI usually will not play: convert them with `tools/convert-to-mp4.ps1` (Windows) or `tools/convert-to-mp4.sh`.
