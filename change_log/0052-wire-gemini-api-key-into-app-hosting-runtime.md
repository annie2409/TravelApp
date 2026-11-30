# 0052 — Wire GEMINI_API_KEY into App Hosting runtime

- **Date (UTC)**: 2026-11-30
- **Type**: change
- **Affects**: infra / frontend

## Summary

Binds Secret Manager secret `GEMINI_API_KEY` into Firebase App Hosting RUNTIME via `frontend/apphosting.yaml`, so YouTube extract and day-stop notes can call Gemini Developer API free-tier `gemini-3.5-flash-lite` on staging after the next rollout.

## Why

PR #36 shipped Gemini free-tier extract/notes with heuristic fallback. The API key is created and stored; App Hosting needs this YAML binding (IAM granted to `wandersync-staging`).

## Architecture decisions

RUNTIME-only (server routes; never `NEXT_PUBLIC_*`). Key is a Gemini Developer API / AI Studio free-tier key (no Blaze prepaid Gemini path). Stored in Secret Manager on `travel-app-505913` for App Hosting; local uses gitignored `frontend/.env.local`.

## Edge cases

Without the secret on a given rollout, extract/notes fall back to heuristics / skip. Free-tier RPM/RPD → 429 → soft-fail.

## Migration / Rollout

Staging needs a new App Hosting rollout so RUNTIME picks up `GEMINI_API_KEY`.
