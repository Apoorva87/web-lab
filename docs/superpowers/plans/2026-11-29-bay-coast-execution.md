# Execution record — Bayline ↔ Coastline

Plan: `2026-11-29-bay-coast-journey.md`. Base: `329e567`. Worktree: `feat/bay-coast-journey`.

- Shared California-time phase/preference functions: implemented; DST, manual override, invalid/denied storage, legacy preference migration covered.
- Shared identity and packaging: implemented; both standalone commands include the two destinations; original source gallery routes retain all assets.
- Departure and arrival: implemented; existing Bayline craft banks toward the ocean; Coastline uses six small renders of the same craft geometry; mist is phase-matched. Automatic updates wait for arrival completion.
- Independent source review: completed by `journey_review`. Important findings fixed in one pass: arrival/departure race and uninterruptible reveal, sky readiness/fallback readiness, boot timeout resurrection, omitted shared files on source routes, mobile light-picker overlap/overflow, stale craft phase assets, stale handoff on canceled navigation, and thrown navigation recovery.
- Meaningful checks: 26 Node tests pass, covering the real transition controller with an injected DOM/event environment as well as route/build/lighting behavior. Both per-scene builds and combined build pass; `git diff --check` passes.
- Browser verification: blocked. `listen EPERM` for local server; Chromium MachPort bootstrap denied; Playwright MCP profile busy; native Safari control timed out. No new desktop/phone screenshot or live round-trip claim. Prior per-scene visual checks are not evidence for this revision.
- No deployment performed.

## Rulings

- Ship synchronized scene-local shared files as well as canonical `shared/`: the existing root gallery is served directly from a branch. Ignoring generated mirrors would break those public paths. Cost: small duplicated assets and a sync step; tests/build scripts synchronize them.
- Test the real request handler without a TCP socket: sandbox prohibits binding. Cost: actual HTTP transport and browser headers still require environment-level verification.
- Render the existing craft offline through a CPU triangle projection and Pillow: GPU/browser execution is blocked. Cost: simplified material reflections and no animated pilot in Coastline's brief craft image; the SF craft/pilot remains live 3D.
- Retain Bayline's existing byline/navigation styling while matching its name typography: another agent is editing those details. Cost: the two headers share identity but are not otherwise identical.
- Automatic phases use the documented fixed California clock schedule rather than astronomy. Cost: sunrise/sunset phases are approximate across seasons; timezone and DST are correct.
