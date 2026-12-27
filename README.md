# light-reader

Small browser extension that flips forced-dark websites into a light theme.

I made this because reading white text on pure black backgrounds strains my eyes, and most extensions only do the reverse (light to dark).

![Before and after preview](assets/preview.png)

## Features
- Toggle per domain from the toolbar popup or with `Alt+Shift+L`
- Three reading presets: **Light**, **Paper** (warm sepia), and **E-Ink** (high-contrast monochrome)
- Keeps images and videos from turning into negatives, with a per-site **Keep original media** toggle for pages that draw text over dark `<canvas>` elements
- Remembers per-site settings locally (`chrome.storage.local`) and syncs across open tabs
- Plain JS/CSS, no build step or dependencies

## Install (Chrome / Edge / Brave)
1. Download and unzip the latest release from [Releases](https://github.com/Rahomeister/light-reader/releases) (or clone this repo).
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder.

## Known issues
- Inline SVG logos sometimes stay inverted.
- On slow connections there can be a brief dark flash before the style kicks in.

## License
MIT