# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0023 — Release the Supabase application to one staging environment](../../change_log/0023-single-staging-release.md)

- **Summary** Retire the Express, Socket.io and Prisma application and its container deployment workflows. The web app uses Supabase for authentication, database operations and private Realtime channels. Changes to the application on main go through one Firebas…
- **Why** The team needs both developers to see deployment failures while keeping one hosted database and one frontend environment.
- **Architecture decisions** CI runs the SQL migrations and authorization suites on a GitHub runner. Playwright checks the built login flow in Chrome using a simulated email provider. Staging uses a keyless Google service account for App Hosting and a GitHub database secret f…
- **Edge cases** Existing trips use the shared Supabase project. Manually installed schema needs a verified history baseline before CLI migration. A frontend rollback does not reverse a committed migration. Private channel policies and verified user profiles conti…

### [0022 — Google sign-in through Supabase](../../change_log/0022-supabase-social-sign-in.md)

- **Summary** Firebase builds can offer Google sign-in through Supabase Auth. Email magic links remain available.
- **Why** The previous Google browser client rejected the staging hostname. A team-owned OAuth client and a stable Supabase callback let the team manage social sign-in for both environments.
- **Architecture decisions** Google returns users to Supabase. The frontend completes social sign-in on its own origin with PKCE and retrieves the existing verified profile. App IDs and trip memberships remain the source of authorization.
- **Edge cases** Preserve the previous Google client as an accepted audience for older builds. A denied sign-in must not take a user to the dashboard using an earlier session.

### [0021 — Firebase App Hosting for the Next.js frontend](../../change_log/0021-firebase-app-hosting.md)

- **Summary** Add Firebase App Hosting configuration for the Next.js app. The frontend uses Node.js 22 in CI and the hosting build. The runbook covers branch selection, browser settings, callback registration and rollout verification.
- **Why** The two-developer team needs a stable staging URL to review changes. Firebase supports a branch-backed deployment that scales down when idle.
- **Architecture decisions** Use `frontend/` as the application root. App Hosting runs Next.js. Supabase provides auth, PostgreSQL APIs and Realtime. The staging branch and production branch can deploy independently in separate Firebase projects.
- **Edge cases** Staging uses real trip data when it points to the live Supabase project. Google sign-in, Maps and email redirects require the staging hostname in their respective allowlists. Changing the public Supabase key requires a fresh frontend build.

### [0020 — Record merged PRs and generate context from the journal](../../change_log/0020-merged-pr-changelog.md)

- **Summary** Every PR merged into main gets a numbered record. The PR template prompts authors to document the purpose, architecture decisions, edge cases and verification results while reviewers can still check them.
- **Why** The previous digest tracked commit history. Recording a merge or regenerating the digest could change the commit SHA and immediately make a verified digest stale.
- **Architecture decisions** The numbered journal is the source of truth. The writer preserves authored entries or creates a record from the merged PR and its changed paths. The briefing reads the 20 most recent entries. Its contents depend on the journal, so committing the b…
- **Edge cases** Rerunning the same merge reuses its existing record. If another PR lands during publication, the writer retries from the new main tip. Missing rationale is marked as undocumented.

### [0024 — Recognize the verified SQL Editor migration baseline](../../change_log/0024-verify-staging-function-baseline.md)

- **Summary** The shared staging database was populated in the Supabase SQL Editor. Its stored routine text differed from the scripts used to build the CI reference database, so the first automated release stopped during read-only verification.
- **Why** The team needs CLI migration history to preserve existing trips and continue deploying from `main`. Replaying old migrations would put that data at risk.
- **Architecture decisions** Compare the complete function catalog with a pair of reviewed SHA-256 fingerprints for historical prefix `20261117090000`. The live database and migration reference have the same 15 routine owners, definition wrappers and executable tokens. Differ…
- **Edge cases** Any other change to a routine or another catalog group blocks reconciliation. The recording transaction rechecks the exact observed schema before inserting historical versions. A retry verifies the existing history.

### [0019 — Use advisory npm audit for frontend dependencies](../../change_log/0019-frontend-dependency-audit.md)

- **Summary** Frontend CI runs `npm audit --audit-level=high` on pull requests and pushes to main. Findings appear in the job log and allow the workflow to continue. The frontend Trivy filesystem scan and its SARIF upload have been removed.
- **Why** Trivy originally gave reviewers early visibility into vulnerable packages and failed main builds for fixable HIGH or CRITICAL vulnerabilities. After PR #3 merged, its frontend run exited 1 with vulnerability and secret scanning enabled. The indivi…

### [0018 — Retire unsupported GitHub Dependency Review](../../change_log/0018-retire-dependency-review.md)

- **Summary** GitHub rejected the dependency review action before it could inspect any packages in this private repository. Removing its pull-request workflow eliminates that persistent CI failure.

### [0017 — Update frontend HTTP dependencies](../../change_log/0017-frontend-http-dependencies.md)

- **Summary** The Supabase integration branch introduced frontend lockfile versions of Axios and follow-redirects with newly applicable security advisories. The lockfile now resolves Axios 1.21.1 and follow-redirects 1.16.3 within the existing dependency ranges.

### [0016 — Trip activity badges](../../change_log/0016-trip-activity-badges.md)

- **Summary** Trip cards show a live unread update count covering messages, activity changes, suggestions, membership changes, and comments generated by other members. Existing trusted notification triggers exclude the actor.

### [0015 — Unread comment badges](../../change_log/0015-unread-trip-comments.md)

- **Summary** Each activity and suggestion shows a badge for unread comments from other members. Opening a thread marks it read through the latest loaded comment. Read positions persist per account.

### [0014 — Trip activity notifications and comment threads](../../change_log/0014-trip-collaboration.md)

- **Summary** Trip members receive notifications for activity changes, trip edits, suggestions, votes, and comments, in addition to chat and member joins. Activity and suggestion cards have their own comment threads.

### [0013 — Fix login crash after sign-out](../../change_log/0013-login-after-sign-out.md)

- **Summary** Signing out after visiting a map no longer crashes the login page. Google Maps can leave the shared Google namespace loaded even when the Google sign-in SDK is absent. The login page now waits for the specific sign-in API before using it.

### [0012 — Correct place opening status](../../change_log/0012-opening-status.md)

- **Summary** Activity creation, editing, and place details now request the timezone offset required by Google's opening-status calculation. Missing status is displayed as “Current status unavailable” instead of incorrectly showing “Closed”.
- **Why** Google's isOpen() can return undefined when required data is missing. Boolean coercion previously converted that unknown result into a false closed status.

### [0011 — Trip date validation](../../change_log/0011-trip-date-validation.md)

- **Summary** New Trip requires the end date to be strictly after the start date when both are provided, regardless of entry order. Invalid or equal dates show an accessible inline alert and cannot be submitted.
- **Why** Prevent accidental reversed trip ranges and guide users while entering dates.

### [0010 — Supabase backend migration](../../change_log/0010-supabase-backend.md)

- **Summary** Add a Supabase backend mode that replaces the hosted Express and Socket.io server with Supabase Auth, PostgreSQL APIs/RPCs, and private Realtime channels.
- **Why** The Cloud Run service is unavailable after its trial ended, and a separate paid server is not desired.

### [0009 — Google OAuth Login](../../change_log/0009-google-oauth-login.md)

- **Summary** Completed Google account login using Google Identity Services. The frontend now renders a stable Google sign-in button, posts the credential to the backend, and keeps using the existing WanderSync JWT/session store.
- **Why** Users need a low-friction way to sign in with their Google account without creating a password.

### [0008 - Agent harness context pack](../../change_log/0008-agent-harness.md)

- **Summary** Added a repo-local agent harness so future agents can start from a small context pack, understand role-specific guidance, and refresh the last 20 tracked code changes without hand-editing docs.
- **Why** The project had a strong `AGENTS.md`, but no deeper agent-readable context tree or mechanical freshness check. The new harness follows research-backed patterns: short entry maps, repository-local knowledge, generated context, and CI checks.

### [0007 — Architecture.md §5.6: envisioned CI/CD pipeline + per-step purpose](../../change_log/0007-architecture-cicd-section.md)

- **Summary** Replaced the short, stale §5.6 stub in `Architecture.md` (which still described the pre-uplift, monolithic pipeline) with a system-level **vision** of the ideal CI/CD pipeline: a 12-step Mermaid diagram and a per-step purpose table covering trigge…
- **Why** The old §5.6 listed only three workflow files and seven generic best practices — it predated the CI/CD uplift (`change_log/0006`) and made no mention of CodeQL, Dependency Review, Trivy, the integration-test split, the immutable release path, smok…

### [0006 — CI/CD uplift: split test stages, security scans, immutable releases, CI_CD.md](../../change_log/0006-cicd-uplift.md)

- **Summary** Replaced the monolithic CI jobs with a properly staged pipeline for both stacks, added supply-chain scanning workflows (CodeQL + Dependency Review + Trivy), introduced a tag-driven immutable release workflow, hardened the deploy workflow with smok…
- **Why** The previous CI ran every check in one job, so a 5-second lint failure took 3 minutes to surface; coverage from unit and integration runs was conflated; and there was no SAST, no PR-time supply-chain check, and no immutable release path. Productio…

### [0005 — Rename Agent.md → AGENTS.md (single source of truth)](../../change_log/0005-rename-agent-md-to-agents-md.md)

- **Summary** Collapsed the previous two-file split (`AGENTS.md` short directory + `Agent.md` long dev guide) into a single canonical **`AGENTS.md`** at the repo root. Deleted `Agent.md`. The new `AGENTS.md` contains the full developer/agent contract (project o…
- **Why** Two files with overlapping intent caused confusion: contributors and agents had to read both to know which was authoritative. The de-facto convention for AI coding tools (Cursor, Claude Code, Aider, Rovo Dev) is `AGENTS.md`. Consolidating to that…
