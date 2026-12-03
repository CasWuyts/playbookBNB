# PlaybookBNB — Ticket Board

Lightweight, repo-based ticketing. One markdown file per ticket in this folder.

**Product:** A basketball playbook maker. Coaches create and manage plays; players view them.

## Workflow

`backlog` → `ready` → `in progress` → `review` → `done`

Update the `status` field in a ticket's frontmatter when it moves. Keep the table below in sync.

## Conventions

| Field | Values |
| --- | --- |
| Type | `chore`, `feature`, `ux`, `qa` |
| Priority | `P0` = must have for MVP, `P1` = should have, `P2` = nice to have |
| Status | `backlog`, `ready`, `in progress`, `review`, `done` |

Ticket IDs are `PB-NNN` and are never reused. Dependencies use ticket IDs.

## Backlog

| ID | Title | Type | Priority | Status | Depends on |
| --- | --- | --- | --- | --- | --- |
| [PB-001](PB-001-scaffold-app-shell.md) | Scaffold the plain HTML/CSS/JS app shell | chore | P0 | backlog | — |
| [PB-002](PB-002-data-model-storage.md) | Play data model + localStorage storage layer | feature | P0 | backlog | PB-001 |
| [PB-003](PB-003-roles-coach-gate.md) | Role selection and coach gate (soft PIN) | feature | P1 | backlog | PB-001 |
| [PB-004](PB-004-court-rendering.md) | Responsive SVG court + player/ball/arrow rendering | feature | P0 | backlog | PB-001, PB-002 |
| [PB-005](PB-005-play-editor.md) | Play editor: create play, drag players, save | feature | P0 | backlog | PB-002, PB-004 |
| [PB-006](PB-006-drawing-tools-undo.md) | Drawing tools (pass/cut/screen) + undo | feature | P1 | backlog | PB-005 |
| [PB-007](PB-007-steps-playback.md) | Multi-step plays and step-through playback | feature | P1 | backlog | PB-005, PB-006 |
| [PB-008](PB-008-coach-dashboard.md) | Coach dashboard: list, search, duplicate, delete, import/export | feature | P0 | backlog | PB-002, PB-005 |
| [PB-009](PB-009-player-view.md) | Player read-only view with step controls | feature | P0 | backlog | PB-004, PB-007 |
| [PB-010](PB-010-sample-plays.md) | Seed sample plays and onboarding empty states | feature | P1 | backlog | PB-002 |
| [PB-011](PB-011-responsive-accessibility.md) | Responsive, touch and accessibility polish | ux | P1 | backlog | PB-005, PB-008, PB-009 |
| [PB-012](PB-012-qa-release.md) | QA, documentation and release | qa | P1 | backlog | all |

## Milestones

| Milestone | Tickets | Outcome |
| --- | --- | --- |
| M1 — Foundation | PB-001, PB-002, PB-004 | App runs, court renders, data persists |
| M2 — Coach MVP | PB-003, PB-005, PB-006, PB-008 | Coach can create and manage plays |
| M3 — Playback & Player | PB-007, PB-009, PB-010 | Plays animate, players can view them |
| M4 — Polish & Release | PB-011, PB-012 | Usable on mobile, tested and documented |

## Definition of done (applies to every ticket)

- Acceptance criteria all checked.
- Works via the documented local server, no console errors.
- Data survives a page reload (where relevant).
- Code follows the existing file/module structure, no frameworks or build step.
- README or ticket notes updated if behavior or setup changed.
