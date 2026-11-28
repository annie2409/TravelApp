# Quality score

Context: docs/agent-harness/quality-score.md

| Area | Evidence | Next verification |
|---|---|---|
| Backend authorization | Migrations define table and column grants, RLS policies and membership-checked RPCs. | Run both SQL suites on the runner-local database. |
| Frontend | Typed data access, SDK integration tests and component tests cover sign-in and trip interactions. | Exercise a real account and refresh the dashboard after provider changes. |
| Realtime | Private channel policies and subscription cleanup protect trip and user broadcasts. | Verify two-account collaboration when changing grants or subscriptions. |
| Release | The staging workflow tests changes, applies migrations, rolls out the frontend and checks the live app. | Verify the release run and its failure notification after changing deployment automation. |
| Agent context | The merge journal feeds a checked-in digest and the harness verifies its freshness. | Cross-link architecture changes from each meaningful PR. |
