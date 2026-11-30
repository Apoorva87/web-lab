# Bayline

An immersive personal homepage: a pilot on a small futuristic craft drifts over an
anime-styled, realistic San Francisco at dusk. The craft flies a slow loop by itself; the
visitor can steer, boost, change the time of day and the pilot, and fly to SF landmarks
whose postcards carry a few life principles.

**The question:** can a personal site feel like a place you visit — a calm, game-like
scene — while every piece of real content (about, résumé, writing, links) stays one
click away and still works when the 3D does not?

## Stack

- Plain HTML, CSS and ES modules. No build step and no package installs.
- [three.js](https://threejs.org) r160 and [@pixiv/three-vrm](https://github.com/pixiv/three-vrm) 3.6.0,
  vendored as minified ES modules in `assets/vendor/` and wired up with an import map.
- WebGL 2 is required. Without it the page shows a short fallback with the résumé and links.
- Node 18+ only for the tests; Python 3 (or any static server) to preview.

## Run

```sh
cd experiments/bayline
npm run dev        # python3 -m http.server 8793 --bind 127.0.0.1
# open http://127.0.0.1:8793/
npm test           # node --test tests/*.test.mjs
```

Open `http://127.0.0.1:8793/?debug` to get `window.__bay` in the console: `shot(eye, at, fov, mirror)`
places the postcard camera directly, which is how new waypoints are framed.

## Controls

Arrow keys steer and climb; hold **X** to boost. **−**/**+** (or the slider) set cruising speed,
**T** cycles the time of day, **P** changes the pilot, **Esc** closes a panel. Drag or scroll
to look around. Hover, focus or tap the pilot for About me, Résumé, Writing, Dashboards,
Projects, photos and pilot choice. On touch screens an on-screen pad replaces the keys.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html`, `styles.css` | The page shell, overlays and panels |
| `resume.js` | The résumé markup shown in the Résumé panel |
| `src/main.js` | Renderer, flight model, camera, destinations, panels and input |
| `src/places.js` | **Waypoints and principles — edit this to add or change them** |
| `src/geo.js` | The made-up but recognisable bay: coastlines, hills, parks, lakes |
| `src/world.js` | Sky, terrain, water (reflections, wakes), trees, fog, the light cloud |
| `src/city.js`, `src/landmarks.js` | Street grid, blocks, traffic, the downtown skyline |
| `src/sights.js` | The detailed waypoint landmarks (Palace of Fine Arts, Lombard Street, Coit Tower, Ferry Building, City Hall, Oracle Park, Alcatraz, Golden Gate Park, Sutro Tower) |
| `src/bridges.js`, `src/boats.js` | Golden Gate and Bay bridges; sailboats, a yacht, a ferry, a container ship |
| `src/pilot.js`, `src/gl.js` | The craft, the VRM pilot, trails; shared shaders and uniforms |

### Editing waypoints

Each entry in `src/places.js` has a `focus` (what the craft flies toward), a `shot` (camera
`eye`, `at`, `fov`) and either a `principle` (`n`, `title`, `line`, optional `credit`) or a
`note`. There can be more places than principles. `npm test` checks that every entry is
complete, that principles are numbered 1..N, and that every postcard camera sits above
ground with a clear line of sight.

## Design and security decisions

- **Content first.** Every destination is a real link or panel; the 3D is decoration around it.
  The bottom bar, pilot menu and waypoint list are buttons and links with accessible names,
  keyboard focus, and touch targets of at least 30 px on coarse pointers (WCAG 2.2 AA asks for 24). Reduced motion stops the drift,
  bobbing and bloom animation.
- **One scene, few draws.** Each landmark is merged into two or three meshes with per-vertex
  colours (`kit()` in `src/sights.js`); lamps, windows and traffic are a single point cloud.
  A second planar reflection is rendered only while a postcard looks across the raised
  Palace lagoon.
- **No third-party requests.** Scripts, fonts, textures and models are served from this
  folder; the only off-site traffic is links the visitor chooses to follow. A dropped `.vrm`
  file is read locally through a `blob:` URL and never uploaded.
- **Headers.** `_headers` (Netlify / Cloudflare Pages format) sets a strict
  Content-Security-Policy. The import map is the only inline script and is allowed by its
  SHA-256 hash — **recompute that hash if you edit the import map**. `blob:` is allowed for
  images and fetches because the glTF/VRM loader decodes embedded textures and dropped files
  through blob URLs; `data:` images cover the CSS film-grain texture. GitHub Pages cannot send
  headers, so `index.html` repeats the policy in a `<meta>` tag (without `frame-ancestors`,
  which only works as a header).

## Validation

Checked in Chromium through Playwright: a maximized visitor window (1728×933) plus separate
1440×900 desktop and 390×844 phone contexts, with the CSP above applied. All eleven waypoint
postcards render, the waypoint list opens and folds, "Next" and Esc behave, the pilot menu,
About and Résumé panels open, there are no console errors, and there is no horizontal
overflow on the phone.

## Findings and limitations

- Frame rate in the maximized window measured 62–65 fps on an Apple-silicon Mac. Hiding all
  the waypoint landmark meshes (about 64k triangles in 29 draws) changed it by 1 fps, so the
  landmarks are not the bottleneck; the full-scene reflection pass and the point cloud are the
  next things to measure.
- Phones get a lighter scene (coarser terrain, no bay reflection, fewer trees).
- The geography is deliberately compressed and stylised; landmark positions are close, not exact.
- The folder is 18 MB, mostly the three pilot models (5–6.6 MB each). Only the chosen pilot is
  fetched, so a first visit downloads about 7 MB.

## Credits

- Pilots: VRoid sample avatars by pixiv / VRoid, with textures shrunk to 1024 px — see
  `assets/pilots/LICENSES.txt` for each model's terms (AvatarSample_C is free to use but not CC0).
- three.js (MIT) and three-vrm (MIT): `assets/vendor/*-license.txt`.
- Playfair Display and DM Sans (SIL Open Font License): `assets/*-license.txt`. The name,
  monogram, loading screen and cream/gold palette follow the "Above the Bay" prototype's type.
- The sky panorama was cut from an image generated for this project; everything else in the
  scene is procedural.
- "Those who are happiest are those who do the most for others" is Booker T. Washington's,
  from *Up from Slavery* (1901).


## Connected journey revision

`npm run dev` now starts the connected preview at port 8800; both `/bayline/` and
`/coastline/` are available. `npm run build` writes a complete connected site into this
experiment's `dist/`, with its root opening this scene. Use that complete output when
hosting so the return link remains available. The historical root-gallery URLs remain
supported through committed shared-asset mirrors.

Lighting defaults to Automatic using California time, including DST. Manual dawn,
daylight, golden hour, dusk, blue hour, and night selections persist across both scenes.
The flight freezes the departure phase through the arrival reveal. A skip link and
reduced-motion path avoid the animation; failure and Back restoration release the UI.

The new journey has 26 passing automated checks at repository root (`npm test`). Its
browser visual/interaction verification is still pending because the sandbox denied
server/browser launch and native browser control timed out. Earlier visual checks in
this README describe the previous independent scene only.
