#!/usr/bin/env bash
# Build a release-variant Android APK with the JS bundle embedded and optionally
# install it on a connected device. Uses the existing android/ debug keystore
# for local signing only (no new keys). Does not print env secret values.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MOBILE="$ROOT/mobile"
ANDROID="$MOBILE/android"
APK="$ANDROID/app/build/outputs/apk/release/app-release.apk"

export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

INSTALL=0
DEVICE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --install) INSTALL=1 ;;
    --device)
      DEVICE="${2:-}"
      if [[ -z "$DEVICE" ]]; then
        echo "--device requires a serial" >&2
        exit 1
      fi
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--install] [--device SERIAL]"
      exit 0
      ;;
    *)
      echo "unknown arg: $1" >&2
      exit 1
      ;;
  esac
  shift
done

if [[ ! -f "$MOBILE/.env" ]]; then
  echo "missing mobile/.env — run npm run env:pull first (secrets stay local)." >&2
  exit 1
fi

if [[ ! -d "$ANDROID" ]]; then
  echo "mobile/android missing — run: (cd mobile && npx expo prebuild --platform android)" >&2
  exit 1
fi

cd "$MOBILE"
set -a
# shellcheck disable=SC1091
source .env
set +a

# Sync Maps API key into the local AndroidManifest (gitignored). Without the
# meta-data, mounting MapView kills the process. JS also guards when empty.
node "$ROOT/scripts/ensure-android-maps-api-key.mjs"

# Sync launcher mipmaps and splash drawables from mobile/assets/* into the
# existing local mobile/android res tree without wiping debug.keystore/Gradle cache.
node "$ROOT/scripts/sync-android-launcher-icons.mjs"

cd "$ANDROID"
# Local untethered APKs embed JS in the release variant. Disable R8 minify for
# this scripted build — Expo's default android.enableMinifyInReleaseBuilds=true
# strips WorkManager/Room and crashes on cold start. Store/EAS signing is separate.
./gradlew :app:assembleRelease --quiet -Pandroid.enableMinifyInReleaseBuilds=false

if [[ ! -f "$APK" ]]; then
  echo "expected APK missing: $APK" >&2
  exit 1
fi

echo "Built $APK ($(wc -c < "$APK" | tr -d ' ') bytes)"

if [[ "$INSTALL" -eq 1 ]]; then
  if ! command -v adb >/dev/null 2>&1; then
    echo "adb not on PATH" >&2
    exit 1
  fi
  if [[ -n "$DEVICE" ]]; then
    ADB=(adb -s "$DEVICE")
  else
    ADB=(adb)
  fi
  "${ADB[@]}" wait-for-device
  # Local release uses the same debug keystore as debug builds — reinstall in place.
  if ! "${ADB[@]}" install -r "$APK"; then
    echo "install -r failed (likely signing mismatch). Uninstalling com.wandersync.mobile and retrying…"
    "${ADB[@]}" uninstall com.wandersync.mobile || true
    "${ADB[@]}" install "$APK"
  fi
  echo "Installed com.wandersync.mobile (release). Cold-start without Metro to verify standalone."
fi
