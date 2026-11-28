# 0025 — Mobile Scaffold

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat / infra
- **Affects**: mobile | infra | docs

## Summary
Added the first WanderSync mobile package as an Expo-managed React Native app.
The scaffold establishes routing, theme tokens, root scripts, and a lightweight
foundation verification command.

## Why
WanderSync needs a native mobile surface for on-trip usage, collaboration, maps,
and offline-first beta work. This PR creates the safe base for later auth,
trip, realtime, and map slices.

## How
- Added `mobile/` with Expo SDK 58, Expo Router, TypeScript, and required native peers.
- Mirrored WanderSync web theme colors into mobile tokens.
- Added a first route shell and foundation verification script.
- Added root mobile convenience scripts.

## Migration / Rollout
None. App-store deployment and EAS release setup are follow-up PRs.

## Follow-ups
- Add shared contracts.
- Add Supabase auth shell.
- Add mobile CI and EAS preview config.

## Architecture decisions

See changed files [Architecture.md](https://github.com/annie2409/TravelApp/blob/0172c1752f8842a2e64224e81530533ff8bf0f45/Architecture.md).

## Edge cases

Undocumented in the PR.

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/0172c1752f8842a2e64224e81530533ff8bf0f45/.agents/read/recent-changes.md) · [Architecture.md](https://github.com/annie2409/TravelApp/blob/0172c1752f8842a2e64224e81530533ff8bf0f45/Architecture.md) · [mobile/.gitignore](https://github.com/annie2409/TravelApp/blob/0172c1752f8842a2e64224e81530533ff8bf0f45/mobile/.gitignore)

<!-- merged-pr:7 -->
- **Merged at** 2026-11-28T09:43:35.000Z
- **Source** [PR #7](https://github.com/annie2409/TravelApp/pull/7) · [merge commit](https://github.com/annie2409/TravelApp/commit/0172c1752f8842a2e64224e81530533ff8bf0f45)
