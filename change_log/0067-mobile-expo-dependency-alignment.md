# 0067 — Mobile Expo dependency alignment

- **Date (UTC)**: 2026-12-07
- **PR / Commit**: TBD
- **Type**: fix / infra
- **Affects**: mobile

## Summary
Aligned the mobile Expo SDK 58 patch dependencies with Expo Doctor's expected
versions. The update keeps the current SDK line while refreshing the lockfile.

## Why
Mobile verification surfaced package-version drift for `expo` and
`expo-router`, plus a fixable critical transitive `cross-spawn` advisory.

## How
- Ran `npx expo install --fix` in `mobile/`.
- Ran non-breaking `npm audit fix --prefix mobile`.
- Left remaining moderate Expo transitive advisories untouched because npm's
  suggested fix downgrades Expo to SDK 52.

## Migration / Rollout
None.

## Follow-ups
- Re-run Expo Doctor when network access to `exp.host` is available.
