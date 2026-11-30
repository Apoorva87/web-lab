# Coastline

A full-screen coastal scene with four always-visible destinations: writings, dashboards, GitHub Pages, and projects in translucent glass panels.

## Run

Requires Node.js 20 or newer. There are no package dependencies to install.

```sh
npm run dev
# http://127.0.0.1:8799
npm test
npm run build
```

Override the preview port with `PORT=8800 npm run dev`. The build copies public files to `dist/` for static hosting. Source files remain in this directory.

## Design and behavior

- All four destinations are visible immediately: Bixby Bridge → writings; Pacific Ocean → dashboards; hills → GitHub Pages; center → projects. No scrolling is required to find a link. On narrow screens, a two-column marker arrangement keeps every destination reachable.
- Native dialog panels have independently scrollable collections: rectangular writing tiles and compact, thumbnail-first dashboard/gallery/project cards. The gallery has nine experiments. External tiles open in new tabs with `noopener noreferrer`.
- The text-only Apoorva Karnik name, typography, and glass treatment are shared between the scene and all panels.
- Thumbnails are local and lazy-loaded. Four come from repository screenshots; remaining SVGs are visibly labeled illustrated overviews. See `assets/previews/README.md` for provenance.
- Panels lock the scene scroll, keep their close control visible, scroll their contents independently, and restore focus to the opener on close or Escape.
- Automatic lighting follows `America/Los_Angeles`, including daylight-saving time: dawn 06:00–08:00, day 08:00–16:00, golden hour 16:00–17:00, dusk 17:00–19:00, blue hour 19:00–20:00, night otherwise. This is an artistic schedule, not a solar-position simulation.
- The light picker offers manual previews. Preferences persist locally when storage is available.
- A slow translucent mist layer provides subtle ambient motion. The background remains stable so all landmarks stay available; this is not a water simulation or 3D scene.
- Pause and reduced motion stop ambient mist; navigation stays usable. Hidden tabs and open dialogs suspend the mist animation.
- Semantic links and native radio controls support keyboard access. Escape closes the light picker and restores focus.
- Content is a curated November 29, 2026 snapshot of https://apoorvakarnik.top/blog, https://apoorvakarnik.top/dashboards, https://apoorvakarnik.top/projects, and the public Apoorva87 GitHub repository/Pages API. Update `content.mjs`; there is no live feed or backend.
- Dashboard artwork is decorative, not a data visualization or a representation of measured values.

## Assets

- `assets/coast.jpg`: generated with the built-in imagegen tool, then JPEG-encoded for delivery. The tool returned **1672 × 941 pixels**, despite the requested 3840 × 2160 prompt. No artificial upscale is used. Replace this asset with a higher-resolution master if native 4K photographic detail is required; text, vector artwork, and layout already scale independently.
- The scene is an artistic interpretation of Big Sur, not a geographically exact photograph. See [the generation prompt](docs/image-prompt.md).
- DM Sans is locally hosted; its license is in `assets/dm-sans-license.txt`. Georgia uses the system font.
- The coastline mark and dashboard illustrations are original SVG/CSS artwork.

## Security

No analytics, cookies, third-party scripts, runtime fetches, secrets, or backend. Content uses static markup and safe DOM updates. Preferences are non-sensitive localStorage values. `_headers` specifies CSP and other security headers for hosts that support that convention; configure equivalent headers on other hosts. The preview server binds to loopback and serves only public page resources.

## Verification

- `npm test`: seven tests cover lighting boundaries, Pacific timezone/DST, overrides, viewport coverage, four simultaneously reachable non-overlapping markers, safe content destinations, and preview asset availability.
- `npm run build`: copies only public assets/modules to `dist/`.
- Native Safari: maximized visitor scene, writing/dashboard/gallery panels, Escape focus return, gallery scrolling with fixed close/identity/footer, and scene preservation verified visually.
- Separate private Safari context: 390 × 844 phone, 667 × 375 landscape phone, and 1440 × 900 desktop inspected. Returned to the normal maximized visitor preview and verified full viewport coverage.
- Automated browser checks were blocked by the shared Playwright profile. Dynamic mobile toolbar collapse and real touch hardware were not tested.
- Reduced-motion behavior is implemented and inspected, but browser emulation and full keyboard traversal remain unverified.
- Gallery destinations come from published repository homepages or the GitHub Pages API. Not every external destination was opened end to end.

The scene remains in this folder; lighting, identity, and journey behavior are shared with Bayline.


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

The shared header now uses the same tagline, font sizing, spacing, and interaction
on both scenes. Its only navigation link flies to the other scene.

At night, an SVG star field and moon light the scene from the left. Stars are clipped
above the hills; the sky tint fades smoothly across the horizon. Three projected sedans
follow a traced road spline when the visitor scrolls, swipes, or uses arrow/Page keys.
The image and cars share crop coordinates, including a portrait crop that keeps the
road visible. Cars use a dimensional body, sloped windows, wheels, contact shadows, and soft headlight pools; their silhouettes foreshorten through bends. SVG nodes are reused during movement. Traffic eases only after input and stops rendering when settled;
pause, reduced motion, dialogs, flight transitions, and hidden tabs suspend it.

The connected journey has 31 automated checks at repository root (`npm test`). Native
Safari checks cover the night scene, scrolling traffic, and the flight to Bayline
with the phase preserved. Separate private-context checks cover 390 × 844 and
1440 × 900 layouts. Real touch hardware, reduced-motion browser emulation, and
console diagnostics remain unverified.
