# Agent Readme

Context: .agents/read/README.md

This is the fast context pack for WanderSync agents. Read this directory after `AGENTS.md` and before opening broad code searches.

## Session Start

1. Read `AGENTS.md`.
2. Read `docs/agent-harness/README.md`.
3. Read `.agents/read/project-map.md`.
4. Read `.agents/read/recent-changes.md`.
5. Pick the relevant role brief in `.agents/read/roles/`.

## What To Open Next

| Task | Next files |
|---|---|
| Backend route or service | `Architecture.md` section 2, `backend/src/routes/`, `backend/src/services/`, `backend/prisma/schema.prisma` |
| Frontend UI or state | `Architecture.md` section 3, `frontend/src/app/`, `frontend/src/components/`, `frontend/src/lib/stores/` |
| Product behavior | `PRODUCT_SPEC.md`, then the touched feature components/routes |
| CI/CD | `CI_CD.md`, `.github/workflows/`, `Architecture.md` section 5.6 |
| Agent harness | `docs/agent-harness/`, `scripts/update-agent-context.mjs`, `scripts/check-agent-harness.mjs` |
| PR prep | `change_log/README.md`, `docs/agent-harness/automation-playbooks.md` |

## Rules

- Keep this directory short and practical.
- Update `.agents/read/project-map.md` when topology, commands, or ownership changes.
- The recent-change digest summarizes the 20 newest numbered changelog entries. Regenerate it from the working tree with `npm run agent:context`. To read another Git snapshot, pass `-- --ref <ref>` or set `AGENT_CONTEXT_REF`.
- Run `npm run agent:check` after changing any file in this directory.

## Principle Source

Read `docs/agent-harness/principles.md` for the durable guidelines behind this context pack.
