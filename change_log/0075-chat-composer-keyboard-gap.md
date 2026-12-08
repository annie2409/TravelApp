# 0075 — Chat composer keyboard gap

- **Date (UTC)**: 2026-12-08
- **PR / Commit**: TBD
- **Type**: fix
- **Affects**: mobile

## Summary
Adds a 64px comfort gap above the software keyboard so the chat composer’s
typed line stays fully visible while typing on Android.

## Why
After the first keyboard inset fix, Pixel chat still clipped about half the
typed characters against the Gboard suggestion strip.

## How
- `KEYBOARD_COMPOSER_GAP` in `keyboardBottomPadding`
- Unit test expectations updated

## Migration / Rollout
Rebuild/reinstall the mobile binary.

## Follow-ups
None.
