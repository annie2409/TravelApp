# 0073 — Mobile chat keyboard avoidance

- **Date (UTC)**: 2026-12-08
- **PR / Commit**: TBD
- **Type**: fix
- **Affects**: mobile

## Summary
Keeps the trip chat composer visible while the software keyboard is open.
Pads the chat panel from Keyboard metrics (minus safe-area bottom) and sets
Android `softwareKeyboardLayoutMode` to `resize`.

## Why
Typing in Chat covered the input: nested workspace layout + Android
edge-to-edge meant SoftInput adjustResize alone did not keep the composer
above the keyboard.

## How
- `keyboardBottomPadding` / `useKeyboardBottomInset`
- ChatPanel applies live bottom padding and dismiss/persist keyboard props
- `app.json` android `softwareKeyboardLayoutMode: resize`
- Unit tests for padding math

## Migration / Rollout
None. Rebuild the mobile binary to pick up app.json + ChatPanel.

## Follow-ups
Reuse the hook for other non-modal composers if needed.
