# Above the Bay

A quiet overlook above San Francisco: a painted panorama you can look around, with the
Golden Gate, the skyline, the Bay Bridge, the coast and the headlands one click away, and a
few thoughts placed in the view. An optional modeled 3D scene sits behind Settings.

This folder started as the portable export of the site published at
`apoorva-above-the-bay.apoorvakarnik.chatgpt.site` (export commit
`e19a18e380f559ba61253a6398628b6b9f61ce50`). Changes since the export:

- A Content-Security-Policy `<meta>` tag in `index.html`, because GitHub Pages cannot send headers.
- The header matches Bayline's: the name in Playfair Display, the Builder · Maker · Tinkerer
  tagline (hover, focus or tap shows logic · craft · curiosity) and the writing · dashboards ·
  projects links, at the same size and position. The rules live in `lockup.css` and the tap toggle
  in `lockup.js`, so the export's own CSS and scripts are untouched. The name keeps the `.brand`
  class because `photo.js` and `app.js` reset the view when it is clicked.
- The About card (`content.js`) links to the same places as Bayline's About panel: Writing,
  Dashboards, Projects, LinkedIn, GitHub and 500px.

## Run

No install or build step. JavaScript modules need HTTP, so don't open `index.html` as a file.

```sh
cd experiments/above-the-bay
python3 -m http.server 8080 --bind 127.0.0.1
# open http://127.0.0.1:8080/  (add ?view=modeled for the 3D scene)
```

## Edit

- `content.js`: the main quote, biography, About-card links and the thought markers.
- `index.html`: page structure, the header and controls.
- `lockup.css`, `lockup.js`: the name, tagline and site links shared in look with Bayline.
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
  The header's name, tagline and links measure the same as Bayline's at 1440×900; on phones they
  share its offsets and sizes, with the name on one line because there is no control column beside it.
- Known gap: the canvas takes keyboard focus (for arrow-key looking) but shows no focus ring.

## Credits and limitations

- three.js 0.180.0 (MIT): `THREE-LICENSE.txt`. Keep it with the bundled library.
- The artwork was generated for this site. It includes anime-inspired fan art (the seated
  character in the overlook images and the modeled scene's figure); the three.js licence grants
  no rights to third-party characters or trademarks.
- `assets/fallback.webp` and `assets/headlands.webp` ship with the export but aren't referenced
  by the current page.
