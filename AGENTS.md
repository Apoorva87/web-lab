# Repository guidance

## Core requirements

Every experiment must be secure, visually appealing, and designed for a good user experience. These are acceptance criteria, not optional finishing touches.

### Security

- Never commit secrets, credentials, tokens, private keys, or real sensitive test data. Use environment variables and placeholder-only `.env.example` files.
- Keep privileged credentials and operations on the server. Browser bundles and browser storage are not secret stores.
- Treat external input as untrusted. Validate it at trust boundaries; prefer safe DOM APIs and sanitize HTML when rendering untrusted markup is necessary.
- For experiments with a backend, enforce authentication and authorization on the server and apply appropriate protections for cookies, CSRF, uploads, and request abuse.
- Keep dependencies minimal, review their provenance and licenses, and address relevant security advisories before deployment. Do not disable security protections to make a demo work.
- Configure deployment security headers for the actual stack and required resources. Avoid permissive CORS and content policies without a documented reason.

### Visual quality

- Establish an intentional visual direction suited to the experiment. Use a coherent type scale, spacing system, palette, and component treatment.
- Prioritize hierarchy, legibility, alignment, and breathing room. Decoration must support the content and interaction.
- Use imagery and motion purposefully. Preserve asset attribution and license requirements.
- Inspect the rendered result, not just the source. Check for clipping, overlap, layout shifts, and inconsistent states.

### UI and accessibility

- Make the primary action and navigation easy to understand. Use meaningful labels and predictable interaction patterns.
- Use semantic HTML, keyboard-operable controls, visible focus, accessible names, sufficient contrast, and comfortable touch targets. Aim for WCAG 2.2 AA.
- Support narrow screens, text zoom, and reduced motion. Avoid essential interactions that depend on hover or animation alone.
- Design loading, empty, error, success, and disabled states where applicable. Provide useful feedback and recovery paths.
- Keep important content reachable if optional graphics or effects fail. Provide pause or direct-access options for immersive experiences.

### Efficiency and maintainability

- Choose the simplest technology that supports the experiment. Different experiments may use different stacks.
- Measure before optimizing. Watch asset sizes, startup work, layout stability, frame time, and battery usage; suspend unnecessary background animation.
- Keep projects independently runnable under `experiments/<name>/`. Document prerequisites, commands, tradeoffs, and known limitations in each project's README.
- Commit lockfiles when using a package manager. Do not commit installed dependencies, generated builds, local configuration, or debugging artifacts by default.
- Keep changes focused. Preserve unrelated work, and extract shared abstractions only when there is demonstrated reuse.

## Validation

- Run the relevant checks for the changed experiment. Add meaningful tests for behavior or risk; do not create tests that merely repeat trivial implementation details.
- For UI changes, inspect desktop and phone layouts, keyboard navigation, reduced motion, and browser console errors.
- Report what was verified and any remaining limitations. Do not claim performance gains without measurements.

## Browser previews

Open the visitor preview in a normal, maximized browser window that follows the window's native dimensions. Use a separate browser context for fixed-width desktop and phone checks. After those checks, bring the visitor preview forward and verify that any full-screen hero fills the available viewport.

## Agent instructions

This file is the shared source of repository guidance for coding agents. Keep tool-specific instruction files short and refer them here. Experiment-specific `AGENTS.md` files may add local commands and conventions.
