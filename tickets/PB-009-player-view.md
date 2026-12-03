---
id: PB-009
title: "Player read-only view with step controls"
type: feature
priority: P0
status: done
depends_on: [PB-004, PB-007]
---

## Why

The second half of the product promise: players must be able to view the plays the coach created, without any risk of editing them.

## User story

As a player, I want to browse and step through plays, so that I can learn my assignments.

## Acceptance criteria

- [x] Player home lists play cards (title, category, step count) with no edit, duplicate or delete actions.
- [x] Search and category filter are available.
- [x] Play detail shows the court, title, description, category and step-through controls (prev/next/play).
- [x] Step notes and current step number are visible.
- [x] Deep link (`#/play/<id>`) opens the play directly; an unknown ID shows a friendly "Play not found" state with a way back.
- [x] Player mode cannot mutate data: no editor entry points, and coach-only routes redirect to the player home.
- [x] Layout is readable on a phone held courtside.

## Implementation notes

- Reuse the same detail renderer as the coach preview; hide coaching controls, keep playback.
- Read-only is enforced in the view/guard layer; storage remains shared.
- Consider `#/` hash routing so static hosting works without rewrites.

## Out of scope

- Player accounts, favorites, notes, quiz/confirmation features.
