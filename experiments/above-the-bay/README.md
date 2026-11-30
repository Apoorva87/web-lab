# Above the Bay

A quiet overlook above San Francisco: a painted panorama you can look around, with the
Golden Gate, the skyline, the Bay Bridge, the coast and the headlands one click away, and a
few thoughts placed in the view. An optional modeled 3D scene sits behind Settings.

This folder is the portable export of the site published at
`apoorva-above-the-bay.apoorvakarnik.chatgpt.site` (export commit
`e19a18e380f559ba61253a6398628b6b9f61ce50`), added here unchanged except for one line: a
Content-Security-Policy `<meta>` tag in `index.html`, because GitHub Pages cannot send headers.

## Run

No install or build step. JavaScript modules need HTTP, so don't open `index.html` as a file.

```sh
cd experiments/above-the-bay
python3 -m http.server 8080 --bind 127.0.0.1
# open http://127.0.0.1:8080/  (add ?view=modeled for the 3D scene)
```

## Edit

- `content.js`: the main quote, biography, GitHub/LinkedIn links and the thought markers.
- `index.html`: page structure, branding and controls.
- `style.css`, `personal.css`: appearance and responsive layouts.
- `photo.js`: panorama rendering, scene blending and navigation.
- `personal.js`: the character interaction and thought cards.
- `app.js`, `character.js`: the optional modeled 3D scene.
- `assets/`: the artwork, as WebP.

## Design and security notes

- The default view is a fixed-viewpoint panorama: visitors look around and zoom, they don't walk
  through a reconstructed city. WebGL 2 renders it, with a Canvas 2D fallback.
- The page loads only its own files plus Google Fonts (DM Sans, Playfair Display); system fonts
  are used if those are unavailable. The CSP allows exactly that and nothing else.
- Checked here in Chromium on desktop (1440×900) and phone (390×844) widths, in both view modes,
  with the CSP enforced: no console errors or policy violations. Every control is reachable with
  Tab in a sensible order, Enter on a view button turns the view, and reduced motion raises no errors.
- Known gap: the canvas takes keyboard focus (for arrow-key looking) but shows no focus ring.

## Credits and limitations

- three.js 0.180.0 (MIT): `THREE-LICENSE.txt`. Keep it with the bundled library.
- The artwork was generated for this site. It includes anime-inspired fan art (the seated
  character in the overlook images and the modeled scene's figure); the three.js licence grants
  no rights to third-party characters or trademarks.
- `assets/fallback.webp` and `assets/headlands.webp` ship with the export but aren't referenced
  by the current page.
