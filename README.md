# Hoy Rooms — Jigjiga room rentals website

A static site: plain HTML, CSS and JavaScript. No build step, no server code.

## Everyday changes

Everything lives in `js/config.js`:

- **Which rooms are free:** set each package's `availability` to `"available"`, `"taken"`,
  or the date it becomes free, e.g. `"2026-12-01"` (shows "Free from 1 December").
  Taken rooms get an "Ask when it's free" WhatsApp button instead.
- `phone` and `whatsapp`: country code + number, digits only (e.g. `251912345678`)
- `location` and `mapCoords`: the address text and the map pin
- Prices, icon chips (`chips`), the full feature list and photos per package in `PACKAGES`
- `host` and `reviews`: "Meet your host" and tenant quotes. The section stays hidden until these
  are filled in — only ever with her real photo, words and genuine tenant quotes.

All text (English and Somali), including the FAQ, is in `js/content.js`.

## Live site

Hosted on GitHub Pages: https://muhsin48ahmed.github.io/hoy-rooms/ (repo: https://github.com/Muhsin48ahmed/hoy-rooms).
Every push to `main` republishes it within a minute or two.

The WhatsApp/Facebook link preview uses full addresses in `index.html` (`og:url`, `og:image`,
`twitter:image`). If the site moves to its own domain, update those three.

## Photos

Room photos live in `images/rooms/` as `<name>-sm.webp` (cards) and `<name>-lg.webp` (full-screen viewer).
List them in a package's `photos` in `js/config.js` and add an `photo.<name>` caption in both languages in `js/content.js`.
The Three-Bedroom is offered as two units with the same layout. Their photos are the `three-a` and
`three-b` entries in `GALLERIES`, listed in the package's `units`; the card gets a "Unit 1 / Unit 2"
switch. To add a third unit, add its photos as `three-c` and list it in `units`.

A package with no photos shows `cover3d` instead: a still picture of its 3D model
(`images/rooms/two-3d.webp`, `three-3d.webp`). Once real photos are added, the photos take over.

Photos that aren't of one rental (the compound, in "Around the house") are listed in `GALLERIES` in
`js/config.js`. The full-width photos at the top of the page and in the photo band are `*-wide.webp`
versions, set directly in `index.html`.

`tools/enhance_photos.py` crops, colour-corrects, sharpens and compresses the originals, and strips
GPS data. Convert the HEIC originals to JPEG first (e.g. with `sips`), then:

```bash
python3 tools/enhance_photos.py compound <folder of originals> images/rooms
```

Photo sets, crops, wide versions and retouches are listed at the top of the script. The edit
removes power lines from open sky (the phone mast is deliberately kept) and paints out printed text
such as a stranger's phone number on a water tank. The `single` set re-grades the room photos already
on the site, so run it only once; with the original room photos, use the `indoor` profile instead.

## Logo and link preview

`images/logo-mark.svg` is the logo. `tools/make_brand_images.py` redraws the PNG icons and
`images/og-preview.jpg` (the picture shown when the link is shared):

```bash
python3 tools/make_brand_images.py .
```

## 3D models

"View in 3D" opens a dollhouse model of each package, seen from above. "Walk inside" switches to
eye level: walls go full height with ceilings and room lights, and you walk in from the front door
(drag to look around; arrow buttons, arrow/WASD keys, or tap the floor to walk; walls stop you).

- `js/3d/layouts.js` — room layouts and furniture positions (metres, approximate)
- `js/3d/furniture.js` — furniture shapes and colours
- `js/3d/build.js` — turns a layout into walls, doors, floors, ceilings and labels
- `js/3d/walk.js` — walking controls
- `js/3d/viewer.js` — the scene, camera and switching between the two views

The 3D library (three.js) is only downloaded when someone opens a model.
3D needs the site to be served (it does not work when `index.html` is opened by double-clicking).

## Flyer

`flyer.html` is a printable A4 flyer in English and Somali. Open it in a browser and press
"Print / Save as PDF". The QR code opens a WhatsApp chat with the number in `js/config.js`.

## Preview

```bash
python3 tools/serve.py
```

(`tools/serve.py` tells browsers to always check for newer files, so changes show up on a normal
reload. Plain `python3 -m http.server` doesn't, and Safari then keeps showing old styles.)

then open http://localhost:8000 (and http://localhost:8000/flyer.html).

## Hosting

Upload the whole folder to any static host (Netlify, Cloudflare Pages, GitHub Pages).
