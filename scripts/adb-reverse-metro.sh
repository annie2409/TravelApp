#!/usr/bin/env bash
# Re-apply USB port-forward so a debug native build can reach Metro at localhost:8081.
# Safe to run after replug.
# Usage: npm run mobile:android:reverse
#        npm run mobile:android:reverse -- --device SERIAL [--port 8081]
set -euo pipefail

PORT="${METRO_PORT:-8081}"
DEVICE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --device)
      DEVICE="${2:-}"
      if [[ -z "$DEVICE" ]]; then
        echo "--device requires a serial" >&2
        exit 1
      fi
      shift
      ;;
    --port)
      PORT="${2:-8081}"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--device SERIAL] [--port PORT]"
      exit 0
      ;;
    *)
      echo "unknown arg: $1" >&2
      exit 1
      ;;
  esac
  shift
done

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
"${ADB[@]}" reverse "tcp:${PORT}" "tcp:${PORT}"
echo "adb reverse tcp:${PORT} -> tcp:${PORT}"
"${ADB[@]}" reverse --list
