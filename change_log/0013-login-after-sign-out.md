# 0013 — Fix login crash after sign-out

- **Date (UTC)**: 2026-11-17
- **Type**: fix
- **Affects**: frontend

## Summary
Signing out after visiting a map no longer crashes the login page. Google Maps can leave the shared Google namespace loaded even when the Google sign-in SDK is absent. The login page now waits for the specific sign-in API before using it.

## Migration / Rollout
Deploy the frontend. No configuration or database changes are required.
