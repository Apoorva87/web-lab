# Coastline

A quiet reading room for writing, dashboards, and links, set against a Big Sur Highway 1 coastal landscape.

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

- Full-viewport coastal scene, editorial typography, selected writing, dashboard links, and profile links.
- Automatic lighting follows `America/Los_Angeles`, including daylight-saving time: dawn 06:00–08:00, day 08:00–17:00, dusk 17:00–20:00, night otherwise. This is an artistic schedule, not a solar-position simulation.
- The light picker offers manual previews. Preferences persist locally when storage is available.
- Slow photograph drift and a translucent mist layer provide subtle motion; this is not a water simulation or panoramic scene.
- Motion can be paused, stops in hidden tabs, and respects the operating system's reduced-motion preference.
- Semantic links and native radio controls support keyboard access. Escape closes the light picker and restores focus.
- Content is a curated snapshot of https://apoorvakarnik.top/ and https://apoorvakarnik.top/blog, retrieved November 29, 2026. Update titles and destinations in `index.html`; there is no live feed or backend.
- Dashboard artwork is decorative, not a data visualization or a representation of measured values.

## Assets

- `assets/coast.jpg`: generated with the built-in imagegen tool, then JPEG-encoded for delivery. The tool returned **1672 × 941 pixels**, despite the requested 3840 × 2160 prompt. No artificial upscale is used. Replace this asset with a higher-resolution master if native 4K photographic detail is required; text, vector artwork, and layout already scale independently.
- The scene is an artistic interpretation of Big Sur, not a geographically exact photograph. See [the generation prompt](docs/image-prompt.md).
- DM Sans is locally hosted; its license is in `assets/dm-sans-license.txt`. Georgia uses the system font.
- The coastline mark and dashboard illustrations are original SVG/CSS artwork.

## Security

No analytics, cookies, third-party scripts, runtime fetches, secrets, or backend. Content uses static markup and safe DOM updates. Preferences are non-sensitive localStorage values. `_headers` specifies CSP and other security headers for hosts that support that convention; configure equivalent headers on other hosts. The preview server binds to loopback and serves only public page resources.

## Verification

- Unit tests: lighting boundaries, Pacific timezone/DST, manual overrides, and invalid preference fallback.
- Safari visual checks: a normal maximized visitor window, plus 1440 × 900 desktop and 390 × 844 phone views in a separate private browsing context.
- Manually verified light selection, Escape focus return, pause/resume, anchor navigation, writing layout, dashboard layout, and hero viewport coverage.
- Automated Playwright checks were blocked by the shared browser profile and local process sandbox. Reduced-motion implementation was inspected but OS-level emulation, full keyboard traversal, and a complete accessibility audit were not performed.
- External destinations were taken from the source site; some were unavailable to the retrieval tool, so not every destination was verified end to end.

All implementation files are isolated to this experiment. No changes are required to other pages.
