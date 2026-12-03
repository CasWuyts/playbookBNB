---
id: PB-001
title: "Scaffold the plain HTML/CSS/JS app shell"
type: chore
priority: P0
status: backlog
depends_on: []
---

## Why

The repo is empty and the workshop uses plain HTML/CSS/JS with no build step. We need a predictable file structure and a running shell before any feature work.

## User story

As a developer, I want a minimal app shell that runs locally, so that every other ticket has a place to land.

## Acceptance criteria

- [ ] Structure exists: `index.html`, `css/`, `js/`, `data/`, `assets/`, `README.md`.
- [ ] `index.html` loads CSS/JS with relative paths and renders a header ("PlaybookBNB"), a main region, and a footer/status area.
- [ ] App boots via a local static server (document `python -m http.server 8000`) with no build step.
- [ ] Base layout uses CSS custom properties for colors/spacing and is mobile-first.
- [ ] No external UI frameworks, CDNs or bundlers required.
- [ ] Browser console shows no errors on load.
- [ ] `README.md` explains how to run the app and lists the folder structure.

## Implementation notes

- Use ES modules (`<script type="module" src="js/app.js">`) and serve over HTTP; `file://` blocks module imports.
- Keep one entry module (`js/app.js`) that imports feature modules.
- Add a `js/config.js` later for constants (app name, PIN, storage keys).

## Out of scope

- Routing, play data, roles, styling beyond the base shell.
