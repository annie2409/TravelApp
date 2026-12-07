# 0069 — Mobile invite share

- **Date (UTC)**: 2026-12-07
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Added a native share action beside the mobile trip invite code. Trip members can
now send a `wandersync://join/{code}` link from the workspace header.

## Why
The parity audit found mobile showed the invite code but did not provide an easy
share flow, while the web app exposes invite links more directly.

## How
- Used React Native `Share.share` from the trip workspace header.
- Kept the existing join deep-link format accepted by mobile join screens.
- Added a core journey assertion so invite sharing remains wired.

## Migration / Rollout
None. Uses existing invite codes and mobile deep-link handling.

## Follow-ups
- Consider adding universal app links once store domains are finalized.
