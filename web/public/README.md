# Public Assets

## PWA Icons

The manifest (`web/src/app/manifest.ts`) declares the scalable SVG icon plus the
PNG variants Chrome on Android needs for home-screen install:

- `icon.svg` — source art (512×512 viewBox)
- `icon-192.png`, `icon-512.png` — generated from `icon.svg`, `purpose: any`
- `icon-maskable-512.png` — full-bleed sage background with the mark inside the
  safe zone, `purpose: maskable`

To regenerate after changing `icon.svg` (ffmpeg decodes the SVG via librsvg):

```sh
ffmpeg -i icon.svg -vf scale=192:192 -frames:v 1 icon-192.png
ffmpeg -i icon.svg -vf scale=512:512 -frames:v 1 icon-512.png
ffmpeg -i icon.svg -vf "scale=410:410,pad=512:512:51:51:color=#4a5d4e" -frames:v 1 icon-maskable-512.png
```

## Screenshots

`screenshots/home-desktop.png` (1280×720, wide) and
`screenshots/home-mobile.png` (390×844, narrow) are real captures of the app
shell referenced by the manifest's `screenshots` entries. Recapture them from a
running dev server with Playwright when the shell changes.
