# 0064 — Patch expo-modules-jsi for Xcode 26.2+

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

`expo run:ios` failed on Xcode 26.2/26.3 while building the ExpoModulesJSI
xcframework: Swift rejected `withEncodedValue` with “sending 'slot' risks
causing data races”. Apply the upstream fix from expo/expo#54073 via
`patch-package` so the pointer crosses the isolated closure as
`UncheckedSendable`.

## Why

SDK 58’s published `expo-modules-jsi@58.0.24` still uses
`nonisolated(unsafe) let slot`, which Xcode 26.2+ flags when captured by
`JavaScriptActor.assumeIsolated`.

## How

- `patches/expo-modules-jsi+58.0.24.patch` (same change as expo/expo#54073)
- `patch-package` postinstall

## Migration / Rollout

`npm install` in `mobile/` applies the patch. Remove when Expo publishes the
fix on the SDK 58 line.

## Also in this PR

Treat `applicationId` as authoritative for Expo Go vs native so Metro-connected
`expo run:*` builds (which still expose `expoGoConfig`) keep `wandersync://`.

## Follow-ups

Drop the patch after a patched `expo-modules-jsi` release.

## Architecture decisions

Prefer a narrow &#96;patch-package&#96; for the published SDK 58 package over disabling Swift concurrency checks. Prefer &#96;applicationId&#96; over &#96;expoGoConfig&#96; when both are present so native packaging wins.

## Edge cases

Expo Go (&#96;host.exp.exponent&#96; / &#96;host.exp.Exponent&#96;) still gets &#96;exp://&#96;. Physical iPhone native builds remain blocked without Apple signing/credentials. Terraform / Supabase Auth URL config is out of scope for this PR.

## Sources

[mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/266089c124d6b989f52ce6e6b6f62de4383b2e8a/mobile/package-lock.json) · [mobile/package.json](https://github.com/annie2409/TravelApp/blob/266089c124d6b989f52ce6e6b6f62de4383b2e8a/mobile/package.json) · [mobile/patches/expo-modules-jsi+58.0.24.patch](https://github.com/annie2409/TravelApp/blob/266089c124d6b989f52ce6e6b6f62de4383b2e8a/mobile/patches/expo-modules-jsi%2B58.0.24.patch)

<!-- merged-pr:49 -->
- **Merged at** 2026-12-06T07:56:17.000Z
- **Source** [PR #49](https://github.com/annie2409/TravelApp/pull/49) · [merge commit](https://github.com/annie2409/TravelApp/commit/266089c124d6b989f52ce6e6b6f62de4383b2e8a)
