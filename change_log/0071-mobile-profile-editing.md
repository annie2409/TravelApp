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
