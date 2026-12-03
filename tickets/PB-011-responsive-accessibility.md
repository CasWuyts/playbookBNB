---
id: PB-011
title: "Responsive, touch and accessibility polish"
type: ux
priority: P1
status: in progress
depends_on: [PB-005, PB-008, PB-009]
---

## Why

Coaches build plays on laptops; players view them on phones courtside. The app must work with touch and be usable by everyone.

## User story

As a coach or player, I want the app to work on my device and be easy to operate, so that I can use it during practice.

## Acceptance criteria

- [ ] Layout works from 360 px to 1440 px with no horizontal scrolling.
- [ ] All primary actions have touch targets of at least 44×44 px.
- [ ] Player dragging works with touch and does not scroll the page while dragging.
- [ ] Every interactive element is keyboard reachable with a visible focus style.
- [ ] Form inputs have labels; validation errors are announced via `aria-live`.
- [ ] Text/background contrast meets WCAG AA (≥ 4.5:1).
- [ ] `prefers-reduced-motion` disables step animations and non-essential transitions.
- [ ] No console errors in the main coach and player flows.

## Implementation notes

- Prefer semantic HTML (`button`, `nav`, `main`, `dialog`) over divs with click handlers.
- Test with browser zoom at 200% and with keyboard only.
- Use axe DevTools or Lighthouse as a smoke check, not as the only test.

## Out of scope

- Full WCAG audit/certification, screen-reader testing on every platform, i18n.
