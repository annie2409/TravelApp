# 0010 — Supabase backend migration

- **Date (UTC)**: 2026-10-19
- **PR / Commit**: Pending
- **Type**: feat / infra
- **Affects**: frontend / infra

## Summary
Add a Supabase backend mode that replaces the hosted Express and Socket.io server
with Supabase Auth, PostgreSQL APIs/RPCs, and private Realtime channels.

## Why
The Cloud Run service is unavailable after its trial ended, and a separate paid
server is not desired.

## How
- Exchange Google ID tokens with Supabase Auth and consume email-link sessions.
- Route existing frontend API groups to Supabase, preserving component contracts.
- Enforce membership, ownership, profile linking, and private place access with
  database grants/RLS; use atomic RPCs for trip creation/join, voting, reordering,
  and place/tag saves.
- Replace live collaboration with private Realtime invalidations and presence.
- Add frontend authentication tests and transactional SQL authorization tests.

## Migration / Rollout
Follow [`supabase/README.md`](../supabase/README.md). Apply migrations, configure
Google/email Auth and private Realtime, set public Supabase environment variables,
then rebuild Vercel. Existing Cloud SQL data requires a separate import; project
creation alone does not migrate it. Legacy backend mode remains available.

## Follow-ups
Hosted schema, Google provider, callback URLs, and private Realtime are configured.
Vercel access was declined; frontend cutover and real Google login/two-account
collaboration verification remain pending. See the rollout guide for exact status.
