# 0101 — Hide map theme names

- **Date (UTC)** 2026-12-31
- **PR / Commit** [#90](https://github.com/annie2409/TravelApp/pull/90)
- **Type** fix
- **Affects** frontend, mobile

## Summary
Remove the palette name from trip maps in both appearances.

## Why
The theme name looked like a place label and distracted from trip information.

## How
The mobile and web headers retain the title and location count. The underlying map styles still respond to appearance changes. Map component and browser tests check that neither palette name is visible.

## Migration / Rollout
No migration. Web tests, production build, mobile tests and both Expo bundle exports passed.
