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

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/2e60729767f6d26ff4fd8df9d638624efe1f0ad0/mobile/package-lock.json) · [mobile/package.json](https://github.com/annie2409/TravelApp/blob/2e60729767f6d26ff4fd8df9d638624efe1f0ad0/mobile/package.json)

<!-- merged-pr:53 -->
- **Merged at** 2026-12-07T12:34:47.000Z
- **Source** [PR #53](https://github.com/annie2409/TravelApp/pull/53) · [merge commit](https://github.com/annie2409/TravelApp/commit/2e60729767f6d26ff4fd8df9d638624efe1f0ad0)
