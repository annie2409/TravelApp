# Builder Brief

Context: .agents/read/roles/builder.md

Use this when implementing code or docs.

## Start

- Read `.agents/read/project-map.md`.
- Read `.agents/read/recent-changes.md` for nearby changes.
- Open only the architecture/product docs relevant to the touched area.

## Working Rules

- Preserve existing patterns before adding abstractions.
- Keep data access typed and test SQL authorization changes.
- Authorize Realtime topics by trip membership or user identity.
- Keep frontend business logic out of `app/page.tsx`.
- Add or update tests in the layer you touch.
- Add a changelog entry for meaningful features, breaking changes, workflow additions, or large refactors.

## Before Handoff & Merge

- Sync/rebase onto `origin/main` and run required checks (`npm run agent:context && npm run agent:check`, plus relevant `frontend` / `mobile` typecheck, lint, test, and build checks).
- Never bypass or ignore failing code or Vercel/deployment checks — fix legitimate failures first (if hosted GitHub Actions jobs fail at 0 steps solely from account billing/spending limits while all local checks pass, note that in the PR verification summary).
- Summarize files changed, verification run, and known risks in the PR description.
- Once synced with `origin/main` and verified green, **always squash and merge** (`--squash --delete-branch`) onto `main` automatically without waiting for manual merge confirmation each time.
