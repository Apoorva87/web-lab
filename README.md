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

There is no repository-wide framework or build command. Start with the smallest stack that suits the experiment; introduce shared tooling when multiple projects need it.

## Working here

Read [AGENTS.md](AGENTS.md) for shared engineering and design rules. See [experiments/README.md](experiments/README.md) when adding an experiment.
