# 0071 — Mobile profile editing

- **Date (UTC)**: 2026-12-07
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Mobile users can now edit their profile name, email, and avatar URL from the
profile screen, matching the web profile modal.

## Why
The parity audit found the mobile profile screen was read-only while web users
could update account details.

## How
- Added editable mobile profile fields and avatar preview updates.
- Added a mobile Supabase profile update API mirroring web behavior.
- Added executable tests for profile form normalization.

## Migration / Rollout
None. Email changes still follow Supabase confirmation rules.

## Follow-ups
- Consider adding native image picking for avatar uploads.

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/package.json](https://github.com/annie2409/TravelApp/blob/09a0a24d36cc62a2243b9b3aee7789b28bc6fcc1/mobile/package.json) · [mobile/scripts/test-profile-form.mjs](https://github.com/annie2409/TravelApp/blob/09a0a24d36cc62a2243b9b3aee7789b28bc6fcc1/mobile/scripts/test-profile-form.mjs) · [mobile/src/features/auth/ProfileScreen.tsx](https://github.com/annie2409/TravelApp/blob/09a0a24d36cc62a2243b9b3aee7789b28bc6fcc1/mobile/src/features/auth/ProfileScreen.tsx)

<!-- merged-pr:57 -->
- **Merged at** 2026-12-07T13:30:17.000Z
- **Source** [PR #57](https://github.com/annie2409/TravelApp/pull/57) · [merge commit](https://github.com/annie2409/TravelApp/commit/09a0a24d36cc62a2243b9b3aee7789b28bc6fcc1)
