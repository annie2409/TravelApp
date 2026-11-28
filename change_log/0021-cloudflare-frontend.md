# 0021 — Cloudflare Workers frontend deployment

- **Date (UTC)** 2026-11-28
- **Type** infra
- **Affects** frontend, deployment

## Summary

Add a Cloudflare Workers deployment path for WanderSync. The frontend and its
assets share a single HTTPS origin, including direct links to trips and invites.

## Why

Vercel rejected preview deployments from the second developer's Git identity.
The team needs a shareable deployment for changes from either contributor to
the private repository.

## Architecture decisions

Deploy the frontend from the monorepo's `frontend` directory. Supabase continues
to supply authentication, data and realtime events directly to the browser.
Provide the public Supabase configuration when building the client bundle.

## Edge cases

The owner selected live Supabase for the first preview. Edits affect live
trips. Use a dedicated test trip to verify collaboration. A separate Supabase
project and rebuild are required for a preview with isolated data.

## Migration / Rollout

See the [Cloudflare frontend runbook](../CI_CD.md#cloudflare-frontend) for
hosting configuration and the signed-in collaboration smoke test.
