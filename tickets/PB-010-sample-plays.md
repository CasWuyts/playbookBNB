---
id: PB-010
title: "Seed sample plays and onboarding empty states"
type: feature
priority: P1
status: in progress
depends_on: [PB-002]
---

## Why

An empty app is hard to demo and confusing on first run. Sample plays show the format and give players something to view immediately.

## User story

As a first-time user, I want example plays, so that I understand what a play looks like before creating my own.

## Acceptance criteria

- [ ] `data/seed-plays.json` contains at least four realistic plays with 2–4 steps each, e.g. Pick and Roll, Horns Set, 3-2 Zone, Baseline Inbound.
- [ ] Every seed play validates against the data model and uses sensible normalized court positions.
- [ ] First run loads the seeds exactly once; user edits/deletions are not overwritten on later visits.
- [ ] Coach settings (or dashboard menu) offers "Restore sample plays" with confirmation.
- [ ] Different empty states for coach ("Create your first play") and player ("No plays yet — ask your coach").

## Implementation notes

- Write seeds by hand or generate them from the editor and paste the JSON.
- Keep seed IDs stable so documentation/screenshots remain meaningful.
- Seed file is static JSON fetched at first run; handle fetch failure gracefully.

## Out of scope

- A play library/marketplace, importing third-party playbooks.
