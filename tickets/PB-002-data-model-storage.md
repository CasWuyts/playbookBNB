---
id: PB-002
title: "Play data model + localStorage storage layer"
type: feature
priority: P0
status: backlog
depends_on: [PB-001]
---

## Why

Coaches need to create and manage plays, and players need to read them. All features depend on one stable data shape and a single storage module.

## User story

As a coach, I want my plays saved on my device, so that they are still there after I close the browser.

## Data model

```json
{
  "id": "uuid",
  "title": "Pick and Roll",
  "description": "High screen, roll to the rim.",
  "category": "offense",
  "steps": [
    {
      "order": 1,
      "players": [{ "id": "p1", "label": "1", "x": 50, "y": 70 }],
      "ball": { "x": 50, "y": 70, "holderId": "p1" },
      "arrows": [{ "from": { "x": 50, "y": 70 }, "to": { "x": 50, "y": 40 }, "type": "pass" }],
      "note": "PG passes to wing"
    }
  ],
  "createdAt": "ISO timestamp",
  "updatedAt": "ISO timestamp"
}
```

Coordinates are normalized `0–100` on the court, independent of screen size.

## Acceptance criteria

- [ ] `js/storage.js` exports: `getPlays`, `getPlay`, `createPlay`, `updatePlay`, `deletePlay`, `duplicatePlay`, `exportPlays`, `importPlays`, `resetToSeed`.
- [ ] Plays persist under a versioned key (`playbookbnb.plays.v1`) and survive reload.
- [ ] First run seeds from `data/seed-plays.json`; later runs never overwrite user data.
- [ ] IDs use `crypto.randomUUID()` with a fallback for older browsers.
- [ ] Corrupt/invalid JSON in localStorage falls back to seed data with a console warning instead of crashing.
- [ ] `importPlays` validates shape and reports errors without wiping existing plays.
- [ ] `createdAt`/`updatedAt` are set by the storage layer, not by callers.

## Implementation notes

- Keep storage synchronous; localStorage is fast enough at this scale.
- Export/import uses a single JSON envelope: `{ "version": 1, "plays": [...] }`.
- Provide a small validation helper used by create/update/import.

## Out of scope

- Backend sync, accounts, multi-device sharing.
