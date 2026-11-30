# Scenic navigation implementation plan

**Goal:** Replace the reading-room layout with a full-screen coastal scene and glass content dialogs.
**Architecture:** Native scrolling provides a continuous camera position across four scenic stops. A sticky viewport holds one photograph and image-anchored buttons; native dialogs contain curated content. No runtime dependencies.
**Tech stack:** HTML, CSS, JavaScript modules, Node built-in test runner.
**Scope:** Only experiments/coastline. Preserve the other experiment and repository files.

## Design
The photograph is the interface: bridge → writings, ocean → dashboards, hills → GitHub Pages, center → projects. Wheel/touch scrolling pans and slightly zooms the scene. Direct navigation works without traversing the route. A quiet identity, progress rail, and light/motion controls frame it. Glass dialogs keep the landscape visible; rectangular writing tiles and square dashboard/gallery tiles provide clear links. Colors: ocean #183746, fog #e6edf0, ink #102632, sand #ead8ba, glass #234455. DM Sans controls, Georgia panel titles. All text left aligned.

## Tasks
- [x] Add tested camera interpolation and crop-safe image positioning in scene.mjs.
- [x] Replace index/styles/app with scenic route, accessible dialogs and authored data in content.mjs. Retain Pacific lighting and motion settings.
- [x] Update build/server public module lists, README; run tests/build, inspect desktop/mobile and native visitor preview.

## Review focus
- Portrait screens must keep each active hotspot visible while covering the viewport.
- Dialog scrolling must not move the scene; Escape and close restore focus.
- Reduced motion and pause must preserve direct access to all four places.
- External tiles use valid HTTPS links and safe new-tab attributes.
- Resizing and end-of-route scrolling must never expose an empty background.

## Final user revision

The user replaced scroll-to-discover with all destinations visible at once, requested compact independently scrollable preview grids, and selected thumbnails that open full pages rather than live iframes. Implemented with a fixed full-height scene, responsive marker placement, shared identity, local preview assets, and native glass dialogs. All tasks complete.

Validation: seven Node tests, build, diff check; Safari phone/landscape-phone/desktop in a separate private context; normal maximized visitor restored. The earlier reviewer findings (short-screen overlaps and small-viewport-height gaps) are addressed by explicit compact marker positions and dynamic viewport height.
