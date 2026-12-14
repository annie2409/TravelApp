# 0089 — Disposable local Supabase validation

- **Date (UTC)**: 2026-12-14
- **Type**: infra
- **Affects**: infra

## Summary

Added an isolated workflow to apply migrations, run the SQL suites, and point web and mobile at one local Supabase backend.

## Why

The SQL-only instructions excluded the local email inbox. Testing authenticated activity persistence across clients should not require staging sign-in, shared data, or cloud credentials.

## How

- Start the CI-pinned CLI with a fresh project ID, a copied migration tree, and a separate CLI home. Publish ports on loopback and keep Mailpit for magic links.
- Run all SQL suites with `psql` against the local database and discard the stack's volumes when finished.
- Document local client settings and callback URLs in the [local development guide](../docs/LOCAL_DEV.md#disposable-supabase-migrations-authorization-and-activity-tests).

## Migration / Rollout

No hosted changes. Use one disposable stack at a time because the API, database, and inbox ports are fixed.
