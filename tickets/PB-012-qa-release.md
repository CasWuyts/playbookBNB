---
id: PB-012
title: "QA, documentation and release"
type: qa
priority: P1
status: in progress
depends_on: [PB-001, PB-002, PB-003, PB-004, PB-005, PB-006, PB-007, PB-008, PB-009, PB-010, PB-011]
---

## Why

The app should be demoable, documented and deployable at the end of the workshop, not just working on the developer's machine.

## User story

As the team, we want a tested and documented build, so that coaches and players can actually use it and we can demo it.

## Acceptance criteria

- [ ] Manual test script covers: first run/seeding, coach PIN, create play, edit, duplicate, delete, export/import, reload persistence, player view, deep link, unknown play.
- [ ] Tested in current Chrome, Edge and Firefox; Safari/iOS Safari if available.
- [ ] README covers features, coach/player modes, default PIN, how to run locally, how to reset data, and the soft-security caveat.
- [ ] App is deployed to GitHub Pages (or exact deployment steps are documented) and loads correctly from the repo URL.
- [ ] All P0/P1 acceptance criteria are met or explicitly deferred with a follow-up ticket.
- [ ] Version tagged `v0.1.0`.

## Implementation notes

- GitHub Pages can serve the static files from the repository root or `/docs`.
- Verify that hash routing and relative asset paths work under the Pages subpath (`/playbookBNB/`).
- Record known limitations in the README instead of hiding them.

## Out of scope

- Automated E2E/unit test suites, CI pipelines (follow-up if time allows).
