# Experiments

Create one descriptive, kebab-case directory per experiment. Keep its dependencies and run commands local to that directory.

Each experiment's README should explain:

1. The idea or question being explored.
2. The technology stack and prerequisites.
3. Exact setup, development, build, and validation commands that apply.
4. Important design and security decisions.
5. Findings, limitations, and asset credits.

To list an experiment on the site, add a card to the root `index.html` with a 960×600 WebP
thumbnail in `assets/thumbs/`. GitHub Pages serves files as they are in the repository (there
is no build step on the site), so the experiment's own `index.html` must run from its folder.
Pages cannot send `_headers`; repeat the Content-Security-Policy in a `<meta>` tag.

Keep thumbnails current: whenever an experiment's first screen changes, recapture its card image
from the running page (1440×900 viewport, after loading settles, scaled to 960×600) in the same
commit, so the index never shows an older version of a page.

Use placeholder data and document any required environment variables in `.env.example`. Add screenshots or diagrams when they help explain the result.
