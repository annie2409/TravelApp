# 0066 — Android standalone release for untethered testing

Date: 2026-12-07
Type: infra
Affects: mobile, docs

## Summary

Add `npm run mobile:android:release` to build/install a release APK with the JS
bundle embedded so Pixel testing works without Metro or USB reverse. Document
the debug red-screen cause and USB reverse / LAN bundler workarounds; keep a
small `mobile:android:reverse` helper in-repo.

## Why

Debug native installs die with “Unable to load script” when the cable or
`adb reverse` drops. Benny needs an install-once, unplug-and-use path.

## How

- `scripts/mobile-android-release.sh` → `assembleRelease` (debug keystore;
  forces `-Pandroid.enableMinifyInReleaseBuilds=false` so R8 does not break
  WorkManager on cold start)
- `scripts/adb-reverse-metro.sh` for post-replug reverse
- `docs/LOCAL_DEV.md` Physical devices section

## Migration / Rollout

`npm run env:pull` then `npm run mobile:android:release -- --install`.

## Follow-ups

Store/Play signing stays on EAS — this path is local untethered only.
