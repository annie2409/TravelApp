# 0049 — Fix nested button in dashboard trip cards

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (pending)
- **Type**: fix
- **Affects**: frontend

## Summary

Stops React hydration warnings (`<button>` cannot contain a nested `<button>`)
on the web dashboard by making trip cards a `role="button"` container instead of
a native `<button>`, so the owner delete control can remain a real button.

## Why

Owner trip cards wrapped the delete control inside a clickable `<button>` card.
Browsers and React flag nested interactive content; journey/fuzz runs surfaced
the hydration console error on every dashboard visit.

## Architecture decisions

Keep delete as `<button type="button">` for accessibility; promote the card to
a focusable `div` with Enter/Space activation.

## Edge cases

Keyboard users can still open a trip with Enter/Space. Delete still stops
propagation so it does not navigate into the trip.

## Migration / Rollout

None.

## Follow-ups

None.

## Sources

`frontend/src/app/dashboard/page.tsx`

## Sources

[frontend/src/app/dashboard/page.tsx](https://github.com/annie2409/TravelApp/blob/610acb9069d592cb26f31f9fa34aaba818fc4645/frontend/src/app/dashboard/page.tsx)

<!-- merged-pr:35 -->
- **Merged at** 2026-11-30T10:27:11.000Z
- **Source** [PR #35](https://github.com/annie2409/TravelApp/pull/35) · [merge commit](https://github.com/annie2409/TravelApp/commit/610acb9069d592cb26f31f9fa34aaba818fc4645)
