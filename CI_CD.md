# Staging CI/CD

The repository has one release target. Code merged to `main` can change the existing Supabase database and the Firebase-hosted app that uses it. Both developers share that data. SQL verification runs on the GitHub runner and consumes no hosted Supabase project quota.

[Release runs](https://github.com/annie2409/TravelApp/actions/workflows/deploy.yml) · [Open staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login)

## What runs

| Event | Checks and effects |
|---|---|
| PR to `main` changing the app, SQL or staging workflow/scripts | Install frontend dependencies, lint, typecheck, run Jest and build Next.js. Playwright exercises the built sign-in page in Chrome, including a declined OAuth callback, email validation and a simulated magic-link request. Start a local Supabase stack, apply migrations and exercise the SQL suites. Release-script tests cover migration history, deployment checks and notifications. |
| Push to `main` touching the same paths | Run CI, authenticate to Google Cloud, apply pending migrations, deploy the tracked frontend to Firebase, then smoke-test the release. |
| Manual run on `main` | Retry the release or use the explicitly selected one-time migration-history operation. |
| Documentation-only change | The agent harness validates relevant context files. Merging a PR still records it in the changelog. |
| PR / push touching `mobile/**` | [Mobile CI](https://github.com/annie2409/TravelApp/actions/workflows/mobile.yml) installs `mobile/` deps, typechecks, runs foundation verification, and runs advisory `expo-doctor`. EAS cloud builds stay manual until Expo project credentials are linked (`mobile/store/README.md`). |

Releases are serialized. The frontend smoke test checks the served Git commit, both sign-in methods, the callback page and the redirect from Supabase to Google. Google account selection and consent remain interactive. A successful rollout appears in both the Actions run and the [Firebase App Hosting console](https://console.firebase.google.com/project/travel-app-505913/apphosting).

## Firebase App Hosting

Project `travel-app-505913` hosts backend `wandersync-staging` in `asia-southeast1`. Actions archives the tracked contents of `frontend/` and adds a public release revision before deploying with the Firebase CLI. App Hosting scales between zero and two runtime instances. To verify a merge, open the **Deploy and verify staging** job and compare its commit with the [revision served by Firebase](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/deployed-revision.txt). PR checks run before merge and the shared staging URL updates after a successful rollout.

| GitHub Actions setting | Purpose |
|---|---|
| Variable `GCP_WORKLOAD_IDENTITY_PROVIDER` | Google workload identity provider resource for this repository's staging workflow on `main`. |
| Variable `GCP_DEPLOY_SERVICE_ACCOUNT` | Keyless service account used to upload source and deploy App Hosting. |
| Secret `SUPABASE_DB_URL` | PostgreSQL **Session pooler** URI from the existing staging project, port 5432, with the database password percent-encoded. Store it in Actions secrets. The deploy job needs database migration privileges. |

In Firebase, grant the staging backend access to its two existing Secret Manager references, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. They are embedded at build time. The browser Maps key is restricted to the intended sites. The Google OAuth client secret belongs in Supabase Auth. [App Hosting configuration](https://firebase.google.com/docs/app-hosting/configure) · [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres).

## Existing migration history

The original tables and policies were installed manually on this Supabase project. The first release must reconcile the historical SQL with the deployed schema. Verification compares catalog definitions with local snapshots for successive historical migrations. Recording a matching prefix writes migration **history** only. A mismatch requires investigation before any release applies later migrations. The workflow never resets, seeds or runs test fixtures on the hosted database.

The original SQL Editor installation through `20261117090000` used different whitespace in 13 routine bodies and omitted one comment. All 15 routine owners, signatures, definition wrappers and executable tokens were checked against the migrations. For this prefix the verifier recognizes the two reviewed SHA-256 fingerprints of the complete function catalog. All other catalog groups must match exactly. Recording checks the observed live fingerprint again inside the transaction.

1. Open **Actions → Staging CI/CD → Run workflow** on `main`. Choose `verify` for `migration_baseline`.
2. If verification reports a matching prefix, dispatch again with `record-and-deploy` and enter the reported end version as `baseline_version`. This checks the live schema again before recording anything.
3. Future releases use `none`, the default. If verification reports drift, inspect the database definitions and migration history before retrying.

## Failure and recovery

A failed release on `main` opens a GitHub issue assigned to **annie2409** and **Bennyhwanggggg** with a link to the failing run. Subsequent failures update the open issue. Each developer controls email and web delivery in their GitHub notification settings. Close the issue once a successful release verifies the fix.

Inspect the first failed job in Actions. If a database migration succeeded before the Firebase rollout failed, the database already contains that migration. Add backward-compatible migrations so the previous frontend can still serve traffic during retries. Fix the failing step, rerun the latest release on `main`, and check the revision smoke test. Use the Firebase rollout history to restore a prior frontend when necessary. Repair database behavior with a reviewed forward migration.

The post-merge agent harness records design decisions, changes, edge cases and verification in `change_log/`.

## Security

The frontend CI job reports npm dependency advisories. A separate CodeQL workflow analyzes JavaScript and TypeScript on pull requests, on pushes to `main` and weekly. Both checks are advisory. Database authorization tests and the sign-in smoke test can fail a staging release.
