# Quality Score

Context: docs/agent-harness/quality-score.md

This is a lightweight ledger for recurring agent review. Grades are directional, not a substitute for tests.

| Area | Grade | Evidence | Next Improvement |
|---|---|---|---|
| Backend architecture | B | Clear route/middleware/prisma/socket layout; Zod conventions documented. | Move growing auth/email logic into services and add rate limiting. |
| Frontend architecture | B | Feature folders, Zustand stores, socket hook, and typed API client are mapped. | Add broader RTL coverage for key trip flows. |
| Realtime safety | B | Socket join path verifies trip membership. | Add regression tests around room authorization and disconnect behavior. |
| CI/CD | B | Both services run advisory npm audit. Backend CI also runs Trivy. Other workflows cover CodeQL, agent context, release, and deployment. | Add agent-harness check to required branch protection after PR lands. |
| Agent legibility | B | `.agents/read/`, `docs/agent-harness/`, generated recent changes, and role briefs now exist. | Add task-specific context command if the repo grows beyond `rg` and this map. |
| Documentation freshness | C | Older auth docs had drift from Google OAuth and magic-link changes. | Keep doc-gardening automation on a weekly cadence. |

## Update Rules

- Update this file when a recurring review finds a durable risk or when an area materially improves.
- Keep each row short enough for agents to scan quickly.
- Prefer linking to tests, docs, or issues when available.
