# Title Font Chooser for YouTube

A Chrome extension to choose the font for YouTube titles:

- **YouTube Sans** (default): downloaded from Google Fonts, without cookies or referrer
- **Roboto**: no extra downloads
- **YouTube Marquee**: leaves YouTube unchanged

Pick one from the toolbar icon; the page updates without a reload. The only
permission is `storage`, to remember your choice. No analytics and no data
collection (see [PRIVACY.md](PRIVACY.md)). Runs only on `youtube.com` and
`youtube-nocookie.com`.

<img src="docs/popup.png" alt="Popup with the three font options" width="280">

Not affiliated with or endorsed by YouTube.

## Build

Requires Python 3 and no other dependencies. One command builds both browsers
from the same source:

```sh
python3 build.py
```

The result is in `dist/`: an unpacked folder and a zip for each of Chrome and
Firefox. GitHub Actions runs the tests and the same build on every push;
download the packages from the run’s **Artifacts**.

- `src/` – shared source code
- `manifests/` – common manifest plus the per-browser differences

Bump `version` in `manifests/base.json` before each release. To run the tests
locally (Node.js 18+): `node --test tests/*.test.mjs`

## Install from source

**Chromium-based browsers:** open `chrome://extensions`, turn on **Developer
mode**, click **Load unpacked** and select `dist/chrome`.

**Firefox 140 or newer:** open `about:debugging#/runtime/this-firefox`, click
**Load Temporary Add-on** and select `dist/firefox/manifest.json`. A temporary
add-on is removed when Firefox closes.

## License

[GPL-3.0](LICENSE). Based on
[change-youtube-font](https://github.com/rajitha302/change-youtube-font),
Copyright (c) 2026 rajitha302, originally released under the
[MIT license](LICENSE.MIT), whose notice is kept.
