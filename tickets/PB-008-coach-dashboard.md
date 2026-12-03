---
id: PB-008
title: "Coach dashboard: list, search, duplicate, delete, import/export"
type: feature
priority: P0
status: in progress
depends_on: [PB-002, PB-005]
---

## Why

Once plays exist, coaches need a home base to find and manage them. This is the coach MVP's landing screen.

## User story

As a coach, I want one place to see, search and manage all plays, so that I can run my playbook without hunting.

## Acceptance criteria

- [ ] Coach home lists plays as cards showing title, category, step count and last updated.
- [ ] Search matches title and description; category filter and sort (newest, oldest, A–Z) work together.
- [ ] Card actions: Open/Edit, Duplicate, Delete (with confirmation).
- [ ] Header actions: New play, Export all (downloads JSON), Import JSON (file picker).
- [ ] Import reports success/error via a visible message and never silently discards existing plays.
- [ ] Empty state has a clear "Create your first play" CTA; no-results state offers "Clear filters".
- [ ] Every action updates the list immediately and persists across reload.

## Implementation notes

- Use the storage module only; no direct localStorage access in UI code.
- Duplicate appends " (copy)" and a new ID/timestamps.
- Export filename: `playbookbnb-plays-YYYY-MM-DD.json`.
- Deleting should confirm with the play title in the message.

## Out of scope

- Folders/tags beyond category, sharing links, server sync.
