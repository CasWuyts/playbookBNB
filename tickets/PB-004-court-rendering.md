---
id: PB-004
title: "Responsive SVG court + player/ball/arrow rendering"
type: feature
priority: P0
status: in progress
depends_on: [PB-001, PB-002]
---

## Why

The court is the core canvas of the playbook. Every play is drawn on it, so it must render consistently on phone and laptop and be reusable in editor, coach list thumbnails and player view.

## User story

As a coach or player, I want a clear basketball court with players and movement, so that I can understand a play at a glance.

## Acceptance criteria

- [ ] `js/court.js` exposes `renderCourt(container, { players, ball, arrows, readonly })`.
- [ ] SVG uses a `0 0 100 100` viewBox so positions map directly to the data model.
- [ ] Court markings: boundary, half-court line and circle, two hoops/backboards, paint/key, free-throw circles, three-point arcs and corner threes.
- [ ] Players render as circles with a visible label/number; ball renders as a distinct marker (with holder indication).
- [ ] Arrow types render distinctly: pass = solid, cut = dashed, screen = T-bar end.
- [ ] Court scales to its container width without distortion or layout shift; works at 360 px and 1440 px.
- [ ] Players and arrows expose accessible names (`<title>` / `aria-label`) and do not rely on color alone.
- [ ] Rendering is pure (no storage access); caller supplies state.

## Implementation notes

- Use one SVG, constructive geometry, no external images.
- Normalize `x`/`y` to `0–100`; convert to SVG coordinates directly.
- Keep colors in CSS custom properties so the court can be themed.
- Re-render on state change; keep it cheap enough for drag updates.

## Out of scope

- Drag interactions (PB-005), arrow creation (PB-006), animation between steps (PB-007).
