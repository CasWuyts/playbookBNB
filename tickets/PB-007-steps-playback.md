---
id: PB-007
title: "Multi-step plays and step-through playback"
type: feature
priority: P1
status: done
depends_on: [PB-005, PB-006]
---

## Why

Basketball plays are sequences. Coaches need to show progression, and players need to step through it at their own pace.

## User story

As a coach, I want to build a play as multiple steps, so that the team can see how the play develops.

## Acceptance criteria

- [x] A play contains one or more steps; the editor shows a numbered step strip.
- [x] Coach can add, duplicate, delete and reorder steps (move left/right at minimum).
- [x] Duplicating a step copies players, ball and arrows so the next step starts from the previous frame.
- [x] A play cannot have zero steps; deleting the only step is blocked with feedback.
- [x] Play detail view has Previous/Next and Play/Pause controls.
- [x] Players animate between steps; duration is short (≈400–600 ms) and the animation can be skipped.
- [x] Playback respects `prefers-reduced-motion` (instant frame changes).
- [x] Keyboard in detail view: ←/→ change step, Space toggles play/pause.
- [x] Current step indicator and step notes are visible.

## Implementation notes

- Steps are independent snapshots; no interpolation data is stored.
- Use CSS transitions on SVG transform/position or `requestAnimationFrame`; avoid heavy libraries.
- Playback timer must be cleared when leaving the view.

## Out of scope

- Exporting plays as video/GIF, advanced easing, synced audio.
