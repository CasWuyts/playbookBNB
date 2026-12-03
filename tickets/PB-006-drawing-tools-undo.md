---
id: PB-006
title: "Drawing tools (pass/cut/screen) + undo"
type: feature
priority: P1
status: in progress
depends_on: [PB-005]
---

## Why

Player positions alone do not explain a play. Coaches need movement: passes, cuts and screens, with the ability to fix mistakes quickly.

## User story

As a coach, I want to draw movement arrows and undo mistakes, so that the play reads like a real diagram.

## Acceptance criteria

- [ ] Toolbar offers: Move, Pass, Cut, Screen.
- [ ] Click-drag (or tap-start/tap-end) on the court creates an arrow from start to end.
- [ ] Pass = solid line, Cut = dashed line, Screen = line ending in a perpendicular bar; styles are visually distinct and legible.
- [ ] Endpoints optionally snap to nearby players within a small radius.
- [ ] Selecting an arrow shows it as selected; Delete/Backspace removes it.
- [ ] Undo (button and Ctrl/Cmd+Z) reverts the last action: arrow added/removed, player moved, ball moved.
- [ ] Arrows persist with the current step and render in the player view.
- [ ] A small legend explains arrow types.

## Implementation notes

- Keep a bounded undo stack (e.g. 30 entries) of editor snapshots.
- Draw arrows in SVG with `marker-end` where practical; screen uses a custom end cap.
- Do not let drawing mode block normal player dragging when Move is active.

## Out of scope

- Freehand drawing, curved arrows, text annotations.
