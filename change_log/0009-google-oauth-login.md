# 0009 — Google OAuth Login

- **Date (UTC)**: 2026-07-18
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: backend | frontend | infra | docs

## Summary
Completed Google account login using Google Identity Services. The frontend now renders a stable Google sign-in button, posts the credential to the backend, and keeps using the existing WanderSync JWT/session store.

## Why
Users need a low-friction way to sign in with their Google account without creating a password.

## How
- Added `User.googleId` and `User.emailVerified`, plus a migration that also makes `passwordHash` nullable for OAuth-only users.
- Hardened `POST /api/auth/google` to verify Google ID tokens server-side, require verified email, reject unsupported legacy email-only accounts, and return safe configuration errors.
- Added comma-separated `FRONTEND_URLS` support for CORS and Socket.io.
- Added setup instructions in `oauth_setup_steps.md`.

## Migration / Rollout
Run backend Prisma generate and migrations. Configure `GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `FRONTEND_URL`, and `FRONTEND_URLS` before deploy.

## Follow-ups
Add auth route rate limiting and security headers.
