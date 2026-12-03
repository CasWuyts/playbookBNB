---
id: PB-003
title: "Role selection and coach gate (soft PIN)"
type: feature
priority: P1
status: in progress
depends_on: [PB-001]
---

## Why

Coaches create and manage plays; players only view them. The app must make that separation obvious even without a real backend.

## User story

As a coach, I want a coach area that players cannot accidentally edit, so that the playbook stays reliable.

## Acceptance criteria

- [ ] First visit shows a role picker: **Coach** and **Player**.
- [ ] Choosing Player stores the role for the session and shows the read-only experience.
- [ ] Choosing Coach asks for a PIN (default `1234`, defined in `js/config.js`); a wrong PIN shows an inline error and does not unlock.
- [ ] Coach area has an "Exit coach mode" action returning to the role picker.
- [ ] Player mode hides/disables create, edit, duplicate and delete actions and blocks coach-only views via a shared guard function.
- [ ] The UI clearly states this is a soft gate (client-side only), not real security.

## Implementation notes

- Store role in `sessionStorage` (`playbookbnb.role`) so a refresh keeps the mode but closing the tab resets it.
- A PIN in frontend code is readable by anyone; document this limitation in the README.
- Route guards should live in one module, not be duplicated per view.

## Out of scope

- Real authentication, password hashing, user accounts, server-side enforcement.
