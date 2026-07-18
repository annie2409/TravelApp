# Technical Debt

Context: docs/agent-harness/technical-debt.md

Keep this queue small. Remove items when fixed; do not let it become a second issue tracker.

| Priority | Area | Item | Suggested Next Step |
|---|---|---|---|
| P1 | Auth security | `/api/auth/*` lacks rate limiting. | Add `express-rate-limit` middleware and backend tests. |
| P1 | Auth logging | Magic-link request logs deployment/email provider diagnostics. | Remove or gate diagnostics before production. |
| P2 | Test coverage | Realtime room authorization lacks focused regression tests. | Add backend Socket.io tests or service-level auth checks. |
| P2 | Docs freshness | Changelog entries stop at May while July commits changed auth, deploy, and CI behavior. | Backfill notable entries or note the gap in the next maintenance PR. |
| P3 | Agent harness | No task-specific context command yet. | Add only when `.agents/read/project-map.md` becomes too large. |

## Maintenance

- Review during doc gardening.
- Promote repeated issues into tests or CI checks.
- Keep stale or completed items out of this file.
