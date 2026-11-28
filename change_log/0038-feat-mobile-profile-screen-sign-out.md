# 0038 — feat(mobile): profile screen + sign-out

- **Date (UTC)** 2026-11-28
- **Type** feat

## Summary

Adds a minimal &#96;/profile&#96; screen showing the signed-in user's name, email, and avatar (or initials) from the existing auth store session. Moves sign-out off the dashboard nav into profile, with a confirm dialog that calls &#96;clearAuth&#96; (Supabase session sign-out). Dashboard name now links to profile; foundation contract asserts…

## Why

Undocumented in the PR.

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/288c85ade3eb09c4514d5e3a8f17459992a77762/mobile/scripts/verify-foundation.mjs) · [mobile/src/app/profile.tsx](https://github.com/annie2409/TravelApp/blob/288c85ade3eb09c4514d5e3a8f17459992a77762/mobile/src/app/profile.tsx) · [mobile/src/features/auth/ProfileScreen.tsx](https://github.com/annie2409/TravelApp/blob/288c85ade3eb09c4514d5e3a8f17459992a77762/mobile/src/features/auth/ProfileScreen.tsx)

<!-- merged-pr:23 -->
- **Merged at** 2026-11-28T11:22:08.000Z
- **Source** [PR #23](https://github.com/annie2409/TravelApp/pull/23) · [merge commit](https://github.com/annie2409/TravelApp/commit/288c85ade3eb09c4514d5e3a8f17459992a77762)
