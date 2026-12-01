<p align="center">
  <img src="icons/logo.svg" width="84" height="84" alt="TubeDeck Logo" />
</p>

<h1 align="center">TubeDeck</h1>

<p align="center">
  <strong>Modular YouTube playback control deck for Chromium-based browsers (Brave, Chrome, Arc, Edge).</strong>
</p>

---

## Overview

TubeDeck is a lightweight, Manifest V3 browser extension designed as a modular control deck for YouTube. Module 01 provides precision playback speed scaling from **0.10x** (slow-motion) up to **8.00x**, with an on-player HUD bezel, keyboard shortcuts, and automatic rate persistence across YouTube's single-page navigation.

---

## Features

| Module / Feature | Details |
| :--- | :--- |
| **Full-Range Speed Engine** | Continuous control from `0.10x` to `8.00x` in `0.05x` / `0.25x` increments |
| **Quick Presets** | One-click presets: `0.25x`, `0.50x`, `0.75x`, `1.00x`, `1.50x`, `2.00x`, `3.00x`, `4.00x`, `6.00x`, `8.00x` |
| **On-Player HUD Bezel** | Non-intrusive, auto-fading readout inside the YouTube player |
| **SPA & Ad Resilience** | Re-applies your target speed after video transitions and skips modifying ad streams |
| **Audio Pitch Preservation** | Toggleable `preservesPitch` support to keep speech intelligible at high and low speeds |
| **Zero Tracking / Minimal Scope** | Uses only `storage` permission and runs strictly on YouTube domains |

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `]` | Increase speed by `+0.25x` |
| `[` | Decrease speed by `-0.25x` |
| `Shift + ]` | Fine increase by `+0.05x` |
| `Shift + [` | Fine decrease by `-0.05x` |
| `\` | Toggle between `1.00x` and your last custom speed |

Shortcuts are automatically ignored while typing in search bars, comment boxes, or editable fields.

---

## Installation (Brave / Chrome)

1. Clone this repository:
   ```bash
   git clone https://github.com/anant-rajj/tubedeck.git
   ```
2. Open `brave://extensions` (or `chrome://extensions`) in your browser.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned `tubedeck` directory.
5. Open or reload any YouTube tab and click the **TubeDeck** icon in the toolbar.

---

## Uninstallation & Complete Removal

1. Open `brave://extensions` (or `chrome://extensions`).
2. Locate **TubeDeck** and click **Remove** to delete the extension and its `chrome.storage.local` preferences.
3. Delete the local repository folder if no longer needed:
   ```bash
   rm -rf /path/to/tubedeck
   ```

---

## License

MIT
