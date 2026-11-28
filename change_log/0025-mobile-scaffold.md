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
