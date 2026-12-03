---
id: PB-005
title: "Play editor: create play, drag players, save"
type: feature
priority: P0
status: done
depends_on: [PB-002, PB-004]
---

## Why

Creating a play is the coach's primary job. The MVP editor needs to turn a court sketch into a saved play.

## User story

As a coach, I want to place players on a court, add details and save, so that I can build my team's playbook.

## Acceptance criteria

- [x] Coach can open "New play" from the dashboard and get an empty court with a default five-player setup.
- [x] Form fields: title (required, max 80), description (optional, max 500), category (`offense`, `defense`, `inbound`, `set`).
- [x] Players can be dragged with mouse and touch; positions update live and are stored normalized.
- [x] Ball can be assigned to a player or placed freely on the court.
- [x] Save validates input (title required), persists through the storage layer, and returns to the dashboard.
- [x] Cancel discards changes, with a confirmation prompt when the play is dirty.
- [x] Opening an existing play loads its current state into the same editor.
- [x] A saved play appears immediately in the coach dashboard.

## Implementation notes

- Editor state is local until Save; do not write on every drag.
- Pointer Events (`pointerdown/move/up`) cover mouse and touch.
- Set `touch-action: none` on the court while dragging.
- Reuse `renderCourt` and overlay drag handles rather than duplicating court code.

## Out of scope

- Arrows (PB-006), multiple steps (PB-007), play templates.
