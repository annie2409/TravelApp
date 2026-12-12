# WanderSync contributor and agent guide

Read the [project architecture](./Architecture.md), [.agents/read/README.md](./.agents/read/README.md) and [agent harness](./docs/agent-harness/README.md) before non-trivial changes.

## Do later (operator)

- **Google OAuth consent App name:** Configure the Google Cloud OAuth consent screen per [`GOOGLE_OAUTH_CONSENT_BRANDING.md`](./GOOGLE_OAUTH_CONSENT_BRANDING.md). Do **not** hardcode the temporary product name WanderSync into OAuth branding or related copy until the final name is decided. No app PR fixes the consent label alone.

## Runtime

The Next.js frontend in `frontend/` deploys to Firebase App Hosting. Supabase provides Auth, PostgreSQL APIs/RPCs and private Realtime channels. Staging is the only web release target. Use Node.js 22 for frontend development. [Local setup](./README.md) · [Verify a web release](./CI_CD.md#verify-a-web-release).

| Change | Location |
|---|---|
| Pages, components and hooks | `frontend/src/app/`, `frontend/src/components/`, `frontend/src/hooks/` |
| Data access, auth and subscriptions | `frontend/src/lib/supabase*.ts`, `frontend/src/lib/stores/` |
| Database behavior and permissions | `supabase/migrations/`, `supabase/tests/` |
| CI, deployment and context automation | `.github/workflows/`, `scripts/`, `docs/agent-harness/` |
| GCP APIs, Secret Manager shells, App Hosting IAM (Terraform) | `infra/` · [docs/INFRA.md](./docs/INFRA.md) |

## Development and verification

- Use strict TypeScript. Fix the underlying type instead of widening it to `any`. Keep page components focused on rendering and navigation. Use flat Zustand stores, Tailwind utilities, and user-safe error messages.
- Enforce data access at the database boundary. Cover authorized and unauthorized cases when editing grants, RLS policies or RPCs.
- Use private trip and user channels for realtime events. Release subscriptions when the user or trip changes.
- Use Jest and React Testing Library to assert user-visible behavior. The recommended frontend coverage target is 60%. Run typecheck, lint, tests and the build for frontend changes. Exercise migrations and SQL tests on a local database before deploying to the shared project.
- Run `npm run agent:context` after editing the journal and `npm run agent:check` before opening a PR.
- Document architectural changes and verification in the PR. Required checks must pass before merge.

## Pull request and merge workflow (mandatory)

1. **Sync with `origin/main` and verify:** Before merging any PR, fetch and rebase/sync the branch onto the latest `origin/main`, then re-run required verification (`npm run agent:context && npm run agent:check`, plus relevant `frontend` / `mobile` typecheck, lint, test, and build checks, and local SQL suites when `supabase/` changes). If `origin/main` advances before merge completes, rebase again, bump any colliding `change_log/NNNN-*.md` entry number, refresh agent context, and re-verify.
2. **Never bypass legitimate check failures:** Never ignore or bypass failing code, test, or Vercel / deployment checks — fix legitimate failures first. If hosted GitHub Actions jobs fail at 0 steps solely due to account billing/spending limits while all local checks pass, note that explicitly in the PR verification summary.
3. **Always squash and merge onto `main`:** Once synced with `origin/main` and verified green, **always squash and merge** onto `main` (`gh pr merge --squash --delete-branch`) automatically without waiting for manual merge confirmation each time.

## Change log workflow (mandatory)

Every PR merged into `main` gets a record in `change_log/`. In the PR description,
explain what changed, why, the architecture decisions, edge cases, and verification
results. A reviewer should be able to distinguish checks that ran from gaps.

For a meaningful change (new feature, breaking change, large refactor), include
an authored entry for review:

1. Create a new file in `change_log/` named `NNNN-<kebab-slug>.md` where `NNNN`
   is the next zero-padded integer (`0001`, `0002`, …).
2. Keep the body **under 300 words**. Use the template in
   `change_log/README.md`.
3. Update `change_log/README.md` to add the new entry to the index table at the top.
4. Link the entry in the PR description. Run `npm run agent:context` and
   `npm run agent:check` after editing the journal.

If the change touches architecture (new external system, new layer, new
deployment target), also update the relevant section in `Architecture.md`
in the same PR.

The post-merge workflow preserves authored entries. When a PR has no entry
of its own, it creates one from the reviewed description and changed paths,
marks missing evidence, updates the index, and refreshes the recent-change
digest. The PR-side harness check is read-only.
