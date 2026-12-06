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
