# Bayline ↔ Coastline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect SF and Big Sur with a short craft-and-mist journey, consistent identity, and continuous California-time lighting.

**Architecture:** Keep both experiments separate and package them under one origin. Shared pure lighting functions define preferences and phase snapshots; small page adapters apply those values to the existing WebGL and photographic scenes. Shared transition code handles fixed route links, arrival cover, skipping, and recovery.

**Tech Stack:** Existing HTML/CSS/ES modules, Three.js in Bayline, Node built-in tests and packaging scripts; no new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-11-29-bay-coast-journey-design.md`

## Global Constraints

- Both scenes default to **Automatic · California time**, using `America/Los_Angeles`, including daylight saving time.
- Store the preference separately from the resolved phase.
- Match departure lighting through the initial destination frame; defer automatic updates during travel.
- Preserve independently runnable experiments and unrelated Bayline work.
- Use “Apoorva Karnik” alone for the top identity and browser title.
- Real destination links must work when animation or WebGL fails.
- Maintain restrictive CSP, reduced motion, keyboard access, and native viewport previews.

## Review Focus

- DST and visitor timezone differences must not change California clock resolution (Task 1).
- Storage denied or stale automatic Bayline values must not force manual dusk (Task 1).
- Crossing a phase boundary mid-trip must not change arrival lighting abruptly (Tasks 1 and 3).
- Double clicks, Back restoration, reduced motion, and loading failure must not strand the visitor behind a cover (Task 3).
- Independent previews and combined routes must load fonts, scripts, and icons under the actual CSP (Tasks 2 and 3).

### Task 1: Shared lighting preference and scene adapters

**Files:** Create `shared/scene-lighting.mjs`, `tests/scene-lighting.test.mjs`; modify `experiments/bayline/src/main.js`, `experiments/coastline/app.mjs`, `experiments/coastline/lighting.mjs`, and both scene styles as needed.

**Interfaces:** `resolveLight(preference, date = new Date()) → phase`; `readPreference(storage) → auto|dawn|day|golden|dusk|blue|night`; `captureLight(preference, renderedPhase) → { preference, phase }`. Invalid preferences become auto. Use `ak-scene-light-v1` for explicitly selected preferences; do not migrate Bayline's automatically persisted legacy value as a manual choice.

- [ ] Add failing tests for the exact phase boundaries in the spec, summer/winter UTC conversion, both DST transitions, invalid values, denied storage, explicit manual override, and a frozen departure snapshot across a phase boundary.
- [ ] Run `node --test tests/scene-lighting.test.mjs` and confirm the intended failures.
- [ ] Implement the shared functions and use them in both scene adapters. Add Automatic to Bayline's picker and keep its selected preference separate from its rendered preset. Add missing visual phases without removing original presets.
- [ ] Recompute Automatic on visible minute ticks and visibility restoration. Suppress changes while travel is active. Only explicit picker/keyboard actions persist a manual preference.
- [ ] Run shared and both existing experiment test suites. Inspect every phase beside its source scene before accepting its grading.

### Task 2: Shared identity and combined packaging

**Files:** Create `shared/identity.css`, `shared/assets/` using the existing licensed fonts and compass; create `scripts/build-journey.mjs`, `scripts/serve-journey.mjs`, and `tests/journey-build.test.mjs`; modify both HTML/CSS shells and Coastline's build/server asset lists.

**Interfaces:** Build output contains `/bayline/`, `/coastline/`, and `/shared/`. Each experiment's standalone build/preview must also resolve its shared dependencies. The preview server serves only public output, never repository files.

- [ ] Add build tests for both HTML entry points and all referenced local fonts, icons, modules, and styles. Assert the server rejects traversal and dotfiles.
- [ ] Centralize Playfair Display/DM Sans identity rules and the compass favicon; apply identical name styling and title to both shells. Preserve existing nonidentity layout and controls.
- [ ] Implement packaging and standalone dependency handling. Add WOFF2 MIME support to Coastline's server. Preserve page-specific CSP and recompute any import-map hash only if that map changes.
- [ ] Run `node --test tests/journey-build.test.mjs`, build both standalone and combined outputs, and verify asset loading with their actual security policies.

### Task 3: Departure, arrival, and round-trip navigation

**Files:** Create `shared/journey.mjs`, `shared/journey.css`, `tests/journey.test.mjs`, and `experiments/coastline/assets/travel/` for phase-matched renders of the existing craft; modify both HTML shells, Bayline's `src/main.js`, and Coastline's `app.mjs`.

**Interfaces:** `startJourney({ destination, light, reducedMotion, depart }) → Promise<void>` accepts only `bayline|coastline`; `depart` invokes the page's visual departure hook. A versioned one-use same-origin session handoff stores only destination, timestamp, preference, and rendered phase. `readArrival(destination) → snapshot|null` validates and consumes it. Navigation uses fixed route mappings; failed/denied handoff storage degrades to normal navigation.

- [ ] Add tests for fixed destinations, invalid/expired/consumed handoffs, phase-boundary continuity, duplicate activation, reduced motion, failure cleanup, and Back restoration.
- [ ] Add visible real route links and a skip action. Extend Bayline's existing curved-flight machinery with a travel hook, without routing travel through landmark panels.
- [ ] Add Coastline's lightweight craft departure and gentle horizon movement. Use phase-matched craft renders from the existing craft geometry; do not introduce an unrelated spaceship illustration.
- [ ] Match overlay hue and brightness to the frozen source phase. Cover destination startup before its first scene paint; remove the cover only when the appropriate scene is ready. Include a bounded fallback that exposes navigation/content if readiness fails.
- [ ] Clear transient state on cancellation, restored pages, and failures. Avoid automatic replay on direct visits. Keep loading distinct from the 3–4 second animation target.
- [ ] Run all tests and both builds. Verify round trips for all phases, fresh Automatic visits, California-time boundary crossings, browser Back, keyboard, reduced motion, denied storage, WebGL failure, and slow/failed asset loads.
- [ ] Inspect a normal maximized visitor window, then desktop and phone in a separate context. Return the visitor preview to the front and verify the scene fills its native viewport. Update both READMEs with commands and measured limitations.

## Current state

Implementation complete in the feature worktree, with 26 automated checks passing and combined plus per-scene builds passing. The browser verification steps remain open: server binding and Chromium launch are sandbox-blocked; Playwright's profile is busy; native Safari control timed out. See the execution record for review fixes and implementation rulings. Unchecked steps above retain the original intended sequence; this status is the implementation record, not a claim that blocked visual checks ran.
