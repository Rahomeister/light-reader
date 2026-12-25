# light-reader

Small browser extension that flips forced-dark websites into a light theme.

I made this because reading white text on pure black backgrounds strains my eyes, and most extensions only do the reverse (light to dark).

![Before and after preview](assets/preview.png)

## Features
- Toggle light mode per domain from the toolbar popup
- Remembers enabled sites in `chrome.storage.local`
- Re-inverts images and videos so they don't look like negatives
- Plain JS/CSS, no build step or dependencies

## Install (Chrome / Edge / Brave)
1. Clone or download this repo.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `light-reader` folder.

## Known issues
- Some sites put text directly over CSS background images or canvas elements, which can mess up contrast.
- Inline SVG logos sometimes stay inverted.
- On slow connections there can be a brief dark flash before the style kicks in.

## License
MIT