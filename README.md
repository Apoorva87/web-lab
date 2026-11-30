# Web Lab

A workspace for experiments with web technologies, interactive pages, graphics, and interface design.

## Principles

- **Secure by design:** protect data, handle untrusted input safely, and keep credentials out of browser code and version control.
- **Visually appealing:** make deliberate choices about typography, color, composition, imagery, and motion.
- **Good UI design:** make interactions clear, accessible, responsive, and consistent.
- **Efficient by default:** choose appropriate tools, measure performance, and keep complexity proportional to the experiment.

## Live site

GitHub Pages serves this repository from `main` at https://apoorva87.github.io/web-lab/. The root
`index.html` links to every experiment; each one runs from its own folder, so
`experiments/<name>/` is served at `/web-lab/experiments/<name>/`.

## Organization

Each project lives in `experiments/<name>/` and can use its own technology stack. Its README documents the question being explored, setup and run commands, validation, and findings.

Bayline and Coastline now share a small static journey layer. From the repository root:

```sh
npm test       # Node tests; no dependency installation
npm run build  # connected /bayline/ and /coastline/ in dist/
npm run dev    # http://127.0.0.1:8800/bayline/
```

The original `experiments/<name>/` URLs still work on branch-based static hosting.
`shared/` is canonical; its scene-local mirrors are shipped so a fresh checkout does not
need a build just to serve those URLs. After editing shared code, run
`node scripts/sync-shared.mjs` and commit the synchronized copies.

Both scenes default to California time (`America/Los_Angeles`, DST-aware). A manual
lighting selection carries between scenes until Automatic is selected again. Departure
freezes the rendered phase through arrival, with a 2.3-second craft/mist departure and
1.05-second reveal. Skip, reduced motion, browser Back, and failed navigation have
explicit recovery paths. The automatic artistic schedule is documented in the journey
spec; it is not an astronomical sunrise/sunset calculation.

The offline craft asset generator uses the existing Bayline geometry and Python Pillow:
`node scripts/render-travel-craft.mjs`. It is optional; generated PNGs are committed.
No Python dependency is needed to run or build the pages.

Latest verification: 26 Node tests and combined/scene builds pass. This journey revision
has not been visually verified in a browser: local server/Chromium launch was denied by
the execution sandbox, the connected Playwright profile was busy, and native Safari
control timed out. The older per-scene visual checks below do not validate the new
transition. No hosted deployment was performed.

## Working here

Read [AGENTS.md](AGENTS.md) for shared engineering and design rules. See [experiments/README.md](experiments/README.md) when adding an experiment.
