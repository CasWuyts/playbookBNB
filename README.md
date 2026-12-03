# PlaybookBNB

A basketball playbook maker. Coaches create and manage plays; players view them.

Built with plain HTML, CSS and JavaScript — no build step, no frameworks. Data is stored locally in the browser (`localStorage`) and seeded with sample plays on first run.

## Status

| Milestone | State |
| --- | --- |
| M1 — Foundation | App shell and storage layer done; court rendering next (PB-004) |
| M2 — Coach MVP | Planned |
| M3 — Playback & Player | Planned |
| M4 — Polish & Release | Planned |

See [`tickets/`](tickets/README.md) for the backlog and acceptance criteria.

## Run locally

ES modules need an HTTP server (opening `index.html` directly with `file://` will not work).

```sh
python -m http.server 8000
```

Then open <http://localhost:8000>.

Any static server works, for example `npx serve .`.

## Project structure

```
.
├── index.html            App shell
├── css/
│   └── styles.css        Base design system and layout
├── js/
│   ├── config.js         Constants, categories, limits, coach PIN
│   ├── storage.js        Play model, validation, localStorage CRUD
│   ├── roles.js          Role selection + coach gate; shared guard functions
│   ├── court.js          Pure SVG court + player/ball/arrow rendering (renderCourt)
│   ├── editor.js         Play editor: create/edit, drag, drawing tools, undo, multi-step
│   ├── playback.js       Multi-step play detail + step-through playback (renderPlayDetail)
│   ├── dashboard.js      Coach dashboard: list/search/filter/sort, duplicate/delete, import/export
│   ├── player-view.js    Player read-only home: cards, search, filter, no mutation
│   └── app.js            Entry point, boot, routing and views
├── data/
│   └── seed-plays.json   Sample plays loaded on first run
├── assets/               Static images and the favicon
└── tickets/              Markdown ticket backlog
```

## Data

- Storage key: `playbookbnb.plays.v1`
- Coordinates are normalized to `0–100`, so plays render at any screen size.
- A play has: `id`, `title`, `description`, `category`, `steps[]`, `createdAt`, `updatedAt`.
- Categories: `offense`, `defense`, `inbound`, `set`.

`js/storage.js` exposes the full API:

```js
import {
  initStorage, getPlays, getPlay, createPlay, updatePlay, deletePlay,
  duplicatePlay, exportPlays, importPlays, resetToSeed,
} from "./js/storage.js";
```

`initStorage()` must be awaited once before reading or writing. Import validates the whole file before changing anything; a single invalid play aborts the import.

### Reset local data

In DevTools:

```js
localStorage.removeItem("playbookbnb.plays.v1");
location.reload();
```

The sample plays will be seeded again on reload.

## Accessibility and browser support

Mobile-first, keyboard-focus styles and reduced-motion support are part of the base styles. Target browsers are current Chrome, Edge, Firefox and Safari.

## Roles & coach gate (PB-003)

On first visit you pick a role:

- **Player** — read-only view. No create/edit/duplicate/delete actions; coach-only routes are blocked.
- **Coach** — asks for a PIN, then unlocks the coach area. **Default PIN is `1234`** (set in `js/config.js`, `COACH_PIN`). **Exit coach mode** returns to the role picker.

Role is kept in `sessionStorage` under `playbookbnb.role`, so a refresh keeps your mode but closing the tab resets it.

Access checks live in one module, `js/roles.js`, via shared guards (`can(action)`, `canAccess(route)`, `requireCoach`). Player mode hides coach-only actions and blocks coach-only views.

## Known limitations

- No backend: plays live only in this browser. Export/import (coach dashboard) will be the way to move data.
- **Soft security only.** The coach PIN is in frontend code and anyone can read it; the role flag is client-side. The coach gate is a UI convenience, **not real authentication or security**.
