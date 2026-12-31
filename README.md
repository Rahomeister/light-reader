# light-reader

Small browser extension that flips forced-dark websites into a readable light theme.

I made this because reading white text on pure black backgrounds strains my eyes, and while there are plenty of dark mode extensions, most lightweight tools only do the reverse.

![Before and after preview](assets/preview.png)

## Features
- **Auto-detect dark sites** (optional): automatically flips forced-dark pages while leaving normal light websites untouched; manual per-site toggles always take precedence
- **Three reading presets:** **Light**, **Paper** (warm sepia), and **E-Ink** (high-contrast monochrome)
- **Quick toggle:** click the toolbar icon or press `Alt+Shift+L`, synced across open tabs
- **Media protection:** keeps images and videos from turning into negatives, with a per-site **Keep original media** toggle for pages that draw text over dark `<canvas>` blocks
- **Lightweight & auditable:** plain Vanilla JS/CSS, no dependencies, no tracking, local storage only (`chrome.storage.local`)

## Install

### Chrome / Edge / Brave
1. Download and unzip the latest release from [Releases](https://github.com/Rahomeister/light-reader/releases) (or clone this repo).
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder.

### Firefox (121+)
1. Download and unzip the latest release from [Releases](https://github.com/Rahomeister/light-reader/releases).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and select `manifest.json` inside the unzipped folder.

## Known issues
- Inline SVG logos sometimes stay inverted.
- On slow connections there can be a brief dark flash before the style kicks in.

## License
MIT