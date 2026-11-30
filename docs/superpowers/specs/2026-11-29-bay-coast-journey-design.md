# Bayline ↔ Coastline journey

Status: user accepted the proposed mist-flight design and added the lighting requirements below. Implementation is present on `feat/bay-coast-journey`; automated checks pass. Visual browser verification and hosted deployment remain pending.

## Experience

- SF → Big Sur: a visible “Fly to Big Sur” link starts a gentle bank and acceleration using Bayline's existing craft. Coastal mist fills the scene, then clears over Bixby Bridge and the content markers appear.
- Big Sur → SF: a visible “Fly to San Francisco” link starts a brief matching craft departure and a gentle horizon rise. Mist reveals the SF scene and its craft resumes flight.
- Target 3–4 seconds of animation when assets are ready. Include a skip link; reduced motion uses immediate navigation with, at most, a brief fade. Do not require scrolling.
- Use a lightweight render of the existing craft for Coastline's departure, preserving its silhouette and phase-dependent illumination. Do not load the whole SF engine on Coastline merely to animate the departure.
- Keep real destination links usable without animation or WebGL. Do not replay travel on an ordinary direct visit or browser Back restoration.

## Lighting: required continuity

The user's additional requirements are: “match the lighting in original seen” and “by default the lighting of the scene (unless changed) should be based on CA time.”

- Both scenes default to **Automatic · California time**, using `America/Los_Angeles`, including daylight saving time. The visitor's device timezone must not choose the scene's time.
- Store the preference separately from the resolved phase. Startup and clock updates must never turn Automatic into a saved manual override.
- A manual choice applies to both scenes and remains active until the visitor selects Automatic again.
- Capture the source scene's rendered phase when travel begins. Departure, craft highlights, mist, arrival cover, and initial destination lighting must all use that phase. Never substitute a fixed white bloom or default dusk. Defer any automatic phase-boundary update until arrival completes.
- Preserve the original scenes' artistic lighting: match exposure, warmth/coolness, and sky/mist colors across the handoff. Do not flatten the original scene just to match a generic overlay.
- Keep dawn, daylight, golden hour, dusk, blue hour, and night distinct where selectable. Bayline currently has golden/dusk/blue/night; Coastline has dawn/day/dusk/night. Both need the same selectable vocabulary and corresponding scene treatments.
- Automatic uses a documented artistic California clock schedule, not a claim of astronomical sunrise/sunset accuracy. Starting schedule: dawn 06:00–08:00; day 08:00–16:00; golden 16:00–17:00; dusk 17:00–19:00; blue 19:00–20:00; night otherwise. These boundaries are an implementation choice, not a user-specified schedule.
- The coast photograph contains baked-in light. Color grading can match atmosphere, but cannot physically relocate its sun or shadows. Verify each phase visually rather than claiming exact physical relighting.

## Shared identity

Use “Apoorva Karnik” alone for the top identity and browser title. Match its placement and Playfair Display styling, with DM Sans for body text and controls. Reuse the compass favicon in both scenes. Keep glass controls, cream/gold accents, thin SVG icons, and focus treatment consistent. No Bayline/Wayfinder branding in the visible identity.

## Architecture and scope

Keep independently runnable experiments. Package a combined same-origin site at `/bayline/` and `/coastline/`, with shared branding and journey code. Carry only validated phase/preference values in a travel handoff; destination URLs are fixed internal routes, never arbitrary query-provided redirects. Preserve each page's security policy.

Bayline is also being worked on separately. Integrate small explicit hooks for travel and lighting; preserve unrelated edits and do not refactor its renderer or controls. Check the working tree again before implementation.

## Approaches considered

1. **Selected: craft flight → matched mist → destination.** Reuses existing flight motion and works with the photographic coast.
2. A continuous 3D coast flight. Requires substantial new terrain/assets and changes the current photographic experience.
3. An ordinary crossfade. Simplest, but loses the visible craft journey the user requested.

## Acceptance

Round trips retain the selected light, including a crossing at a clock-phase boundary. Fresh visits use California time. Returning to Automatic restores clock-following behavior. Fonts, identity, and favicon match. Normal native-size maximized previews fill the viewport; separate desktop and phone checks cover layout, keyboard navigation, reduced motion, loading failures, and browser history.
