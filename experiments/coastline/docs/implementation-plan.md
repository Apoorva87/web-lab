# Coastline implementation plan

Goal: an independent coastal reading room for writing, dashboards, and links, with Pacific-time lighting and optional gentle scenery motion.

Architecture: buildless HTML/CSS and small ES modules; a local landscape asset; no runtime services or third-party scripts. A dependency-free build copies deployable files to dist. Keep every change inside this experiment.

Design: a Big Sur Highway 1 photograph fills the first viewport. White editorial typography and a restrained blue reading surface keep content legible. Selected writing and dashboards link to existing content. Controls allow automatic or manually selected light and paused motion.

1. Test Pacific-time phase selection, seasonal timezone handling, and invalid preferences; implement the pure lighting module.
2. Build the responsive reading experience, real content links, accessible controls, and local assets.
3. Verify desktop, phone, keyboard, reduced-motion, time controls, local requests, and viewport sizing in isolated browser contexts.
4. Document assets, source links, commands, and limitations; package and publish a private preview.

Lighting uses a documented artistic daily schedule, not astronomical sunrise calculations. Content is a curated snapshot, not a live feed.
