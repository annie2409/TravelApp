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
- Built the link in `inviteLink.ts` (`buildInviteUrl`), sharing `extractInviteCode`
  with the pending-invite parser so both use the existing join deep-link format.
- Added executable core journey assertions on the URL builder and round trip with
  the code parser; `test:journeys` now runs with `--experimental-strip-types`.

## Migration / Rollout
None. Uses existing invite codes and mobile deep-link handling.

## Follow-ups
- Consider adding universal app links once store domains are finalized.

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/package.json](https://github.com/annie2409/TravelApp/blob/3f9e3ec3ddafd9b5d95b0272b01a1a752c1ba951/mobile/package.json) · [mobile/scripts/test-core-journeys.mjs](https://github.com/annie2409/TravelApp/blob/3f9e3ec3ddafd9b5d95b0272b01a1a752c1ba951/mobile/scripts/test-core-journeys.mjs) · [mobile/src/features/trips/TripWorkspaceScreen.tsx](https://github.com/annie2409/TravelApp/blob/3f9e3ec3ddafd9b5d95b0272b01a1a752c1ba951/mobile/src/features/trips/TripWorkspaceScreen.tsx)

<!-- merged-pr:55 -->
- **Merged at** 2026-12-07T13:03:28.000Z
- **Source** [PR #55](https://github.com/annie2409/TravelApp/pull/55) · [merge commit](https://github.com/annie2409/TravelApp/commit/3f9e3ec3ddafd9b5d95b0272b01a1a752c1ba951)
