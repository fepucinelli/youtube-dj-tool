# YouTube DJ Tool

A Chrome extension that turns YouTube's video player into a DJ-style pitch/speed controller. Adjust playback rate with a hardware-inspired vertical pitch fader, calculate output BPM in real time, and snap back to zero with a single button.

---

## Preview

![YouTube DJ Tool in action — pitch fader at +3%, BPM OUT showing 123.6 while Frankie Knuckles plays](assets/screenshot.png)

---

## Features

- **Vertical pitch fader** — CDJ-style control surface with ±6%, ±10%, ±16%, and WIDE (±100%) ranges
- **Real-time BPM calculator** — enter the track's native BPM and the display shows the shifted BPM as you move the fader
- **State sync** — reopening the popup reflects the speed already applied to the current tab
- **Error indicator** — LED turns red if the extension can't reach the page's video element
- **Zero-snap** — RESET button instantly returns playback to 1× speed
- **Accessible** — ARIA labels and live regions throughout

---

## Installing Locally (Developer Mode)

No build step or Web Store listing needed — Chrome can load extensions directly from a local folder.

### Prerequisites

- **Google Chrome** 120 or later
- **Git** (to clone) or just download the ZIP from GitHub

### Step-by-step

**1. Get the code**

```bash
git clone https://github.com/fepucinelli/youtube-dj-tool.git
cd youtube-dj-tool
```

Or click **Code → Download ZIP** on GitHub and unzip it anywhere on your machine.

**2. Open the Extensions page**

Paste this into Chrome's address bar and press Enter:

```
chrome://extensions
```

**3. Enable Developer Mode**

In the top-right corner of the Extensions page, flip the **Developer mode** toggle to ON.

![Developer mode toggle location](https://developer.chrome.com/static/docs/extensions/get-started/tutorial/hello-world/image/extensions-page-e0d64d89a6acf_1920.png)

**4. Load the extension**

Click **Load unpacked**, then navigate to and select the root folder of this project — the one that contains `manifest.json`.

**5. Pin it to the toolbar**

Click the puzzle-piece icon (🧩) in Chrome's toolbar → find **YouTube DJ Tool** → click the pin icon so it's always visible.

**6. Use it**

Open any YouTube video, click the vinyl record icon in the toolbar, and start mixing.

> **Tip:** After editing any source file, go to `chrome://extensions` and click the refresh button (↺) on the extension card to reload your changes.

---

## Project Structure

```
youtube-dj-tool/
├── manifest.json              # Extension manifest (MV3)
├── README.md
├── assets/
│   ├── screenshot.png         # Preview screenshot
│   └── icons/
│       ├── icon16.png         # Toolbar icon
│       ├── icon48.png         # Extensions page icon
│       └── icon128.png        # Web Store / details icon
└── src/
    ├── content/
    │   └── index.js           # Content script — controls video.playbackRate
    └── popup/
        ├── popup.html         # Extension popup markup
        ├── popup.css          # Hardware-aesthetic styles
        └── popup.js           # UI controller + BPM calculation
```

---

## Architecture

### Content Script (`src/content/index.js`)

Injected into every `youtube.com` page at `document_idle`. Listens for Chrome runtime messages and directly mutates `HTMLVideoElement.playbackRate`.

| Message action | Payload              | Response              |
|----------------|----------------------|-----------------------|
| `SET_SPEED`    | `{ speed: number }`  | `{ success, speed }`  |
| `GET_SPEED`    | —                    | `{ success, speed }`  |

Speed is a playback rate multiplier (`1.0` = normal). The content script clamps the value to `[0.0625, 16]` to stay within YouTube's enforced limits.

### Popup (`src/popup/popup.js`)

A plain ES2022 controller object (`DJController`) that:

1. Reads the current speed from the active tab on popup open (`GET_SPEED`) and syncs the fader position.
2. Translates fader percentage offsets to playback rate multipliers via `1 + percent / 100`.
3. Sends `SET_SPEED` messages on every fader `input` event.
4. Computes output BPM as `nativeBpm × playbackRate` when a native BPM is provided.

### Messaging

The popup uses `chrome.tabs.sendMessage` wrapped in a Promise that resolves with either the content script's response or a structured error object. Failed sends toggle the red LED in the header.

---

## Pitch Range Reference

| Mode  | Range  | Useful for                          |
|-------|--------|-------------------------------------|
| ±6%   | ±6%    | Tight beatmixing (CDJ default)      |
| ±10%  | ±10%   | Wide beatmixing, tempo correction   |
| ±16%  | ±16%   | Key-shifted remixes, mashups        |
| WIDE  | ±100%  | Extreme time-stretch, ear training  |

---

## BPM Calculator

1. Find the track's native BPM (via a service like [tunebat.com](https://tunebat.com) or your DAW).
2. Type it into the **NATIVE BPM** field in the popup.
3. Move the pitch fader — the **BPM OUT** display updates in real time.

**Formula:** `BPM_out = BPM_native × (1 + pitch% / 100)`

---

## Browser Compatibility

Tested on **Chrome 120+**. The vertical range input relies on `writing-mode: vertical-lr` and `::-webkit-slider-*` pseudo-elements — both Chromium-only. Firefox and Safari are not supported by Chrome extensions, so no cross-browser CSS is needed.

---

## Development Notes

- **No build step** — plain HTML/CSS/JS, load directly as unpacked.
- **Manifest V3** — uses `activeTab` + `host_permissions` instead of the deprecated `tabs` permission.
- **CSP** — MV3 default CSP allows Google Fonts to load in extension popups via stylesheet links.
- After editing any file, reload the extension from `chrome://extensions` to pick up changes.

---

## Contributing

1. Fork the repo and create a feature branch.
2. Make changes in `src/`.
3. Test by loading unpacked on `chrome://extensions`.
4. Open a pull request with a clear description of what changed and why.

---

## License

MIT — do whatever you like, attribution appreciated.
