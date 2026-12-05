# 0056 — Web mobile browser layout

- **Date (UTC)**: 2026-12-05
- **PR / Commit**: (this PR)
- **Type**: fix
- **Affects**: frontend

## Summary
Make the Next.js web app usable in a phone browser (~390px). Trip itinerary
filters and day-route controls no longer clip off-screen; primary tap targets
and modals work better on narrow viewports. Playwright asserts no horizontal
overflow on key routes.

## Why
Auditing the web app at iPhone width showed filter chips and “Plan day route”
controls extending past the viewport (clipped by `overflow-x: hidden`), plus
undersized back/invite controls and modals that were awkward on short screens.

## How
- Stack/wrap itinerary filter and day headers; scroll filter chips inside
  `min-w-0` containers
- Enlarge trip/places/nav tap targets; responsive notification panel width
- Mobile-friendly modal sheet (`max-h` + scroll); calendar toolbar wrap
- Playwright `e2e/mobile-layout.browser.ts` (mocked Supabase session) in
  `test:ui` / CI frontend job

## Migration / Rollout
None.

## Follow-ups
Optional: harden FullCalendar phone layout further; visual baselines if needed.
