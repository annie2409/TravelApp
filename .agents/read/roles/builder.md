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

## Before Handoff

- Run targeted tests or typechecks.
- Run `npm run agent:check` if harness files changed.
- Summarize files changed, verification run, and known risks.
