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

## Architecture decisions

&#96;assembleRelease&#96; with the existing local &#42;&#42;debug&#42;&#42; keystore (no new keys). Script passes &#96;-Pandroid.enableMinifyInReleaseBuilds=false&#96; — Expo’s default minify=true R8-stripped WorkManager and crashed on cold start. Keep &#96;mobile:android:reverse&#96; in-repo instead of &#96;/tmp&#96; watchdogs.

## Edge cases

&#96;install -r&#96; works when signing matches; script uninstalls/retries on mismatch. &#96;android/&#96; remains gitignored (CNG); minify override lives in the script.

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/c1f5569ce7bab93b029b68cc0d17eebf2441807c/docs/LOCAL_DEV.md) · [package.json](https://github.com/annie2409/TravelApp/blob/c1f5569ce7bab93b029b68cc0d17eebf2441807c/package.json) · [scripts/adb-reverse-metro.sh](https://github.com/annie2409/TravelApp/blob/c1f5569ce7bab93b029b68cc0d17eebf2441807c/scripts/adb-reverse-metro.sh)

<!-- merged-pr:52 -->
- **Merged at** 2026-12-07T05:41:37.000Z
- **Source** [PR #52](https://github.com/annie2409/TravelApp/pull/52) · [merge commit](https://github.com/annie2409/TravelApp/commit/c1f5569ce7bab93b029b68cc0d17eebf2441807c)
