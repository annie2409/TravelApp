# Project Map

Context: .agents/read/project-map.md

WanderSync is a TypeScript monorepo for collaborative travel planning.

## Runtime

| Area | Stack | Primary paths |
|---|---|---|
| Hosted backend | Supabase Auth, PostgreSQL APIs/RPCs and private Realtime channels | `supabase/`, `frontend/src/lib/supabase*.ts` |
| Shared domain logic | Location-aware IANA timezone resolution and Google Calendar export helpers | `packages/shared/`, mirrored 1:1 in `frontend/src/lib/` and `mobile/src/lib/` |
| Frontend | Next.js App Router, React, Zustand, Tailwind. Firebase App Hosting builds from `frontend/`. | `frontend/src/`, `frontend/apphosting.yaml`, [rollout runbook](../../CI_CD.md#firebase-app-hosting) |
| Docs and process | Markdown plus GitHub Actions | `AGENTS.md`, `Architecture.md`, `PRODUCT_SPEC.md`, `CI_CD.md`, `change_log/` |
| Agent harness | Repo-local context, principles, checks | `.agents/read/`, `docs/agent-harness/`, `scripts/` |

## Commands

| Purpose | Command |
|---|---|
| Root setup | `npm run setup` |
| Frontend dev server | `npm run dev` |
| Database authorization and collaboration tests | `supabase/tests/` on a [disposable local Supabase stack](../../docs/LOCAL_DEV.md#disposable-supabase-migrations-authorization-and-activity-tests) or the [CI runner](../../CI_CD.md). |
| Frontend tests | `npm test --prefix frontend` |
| Frontend typecheck | `npm run typecheck --prefix frontend` |
| Refresh context from numbered changelog entries in the working tree | `npm run agent:context` |
| Check agent harness | `npm run agent:check` |

## Architectural Guardrails

- Database grants, RLS policies and RPCs enforce authorization in Supabase.
- Use database functions for atomic multi-row writes.
- Use private Realtime channels with trip or user membership checks.
- Frontend state stays in flat Zustand stores with selector-based subscriptions.
- Tailwind is preferred; custom CSS belongs in `frontend/src/app/globals.css`.

## Change Process

- Meaningful changes require a `change_log/NNNN-*.md` entry under 300 words.
- Index and link authored entries in the PR. After merge, the harness records each PR, using its reviewed description and changed paths when no entry was supplied.
- Update `Architecture.md` when adding a new layer, external system, or workflow surface.
- Put harness changes through `npm run agent:context && npm run agent:check`.
- Before merging, sync/rebase onto `origin/main` and re-run required checks (`npm run agent:context && npm run agent:check`, plus relevant `frontend` / `mobile` typecheck, lint, test, and build checks).
- Never bypass failing code or Vercel/deployment checks — fix legitimate failures first (note 0-step hosted GitHub Actions billing/spending-limit failures in the PR verification summary when all local checks pass).
- Once synced with `origin/main` and verified green, **always squash and merge** (`--squash --delete-branch`) onto `main` automatically without waiting for manual merge confirmation.
