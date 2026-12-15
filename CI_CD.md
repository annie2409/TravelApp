# Staging CI/CD

The web app has one release target, `staging`. Both developers use the same Firebase-hosted frontend and Supabase data. SQL tests run against a local database on the GitHub runner.

## Verify a web release

1. Open the repository's deployment history and select `staging` to find the commit and its **Deploy and verify staging** job. The Staging CI/CD workflow lists automatic and manual runs on `main`. [GitHub deployments](https://github.com/annie2409/TravelApp/deployments) · [Main workflow runs](https://github.com/annie2409/TravelApp/actions/workflows/deploy.yml?query=branch%3Amain)
2. Find the latest successful **Deploy Firebase staging** step and compare that run's commit SHA with the revision Firebase serves. A manual `migration_baseline=verify` run can report success after checking the database alone. A docs-only merge can also advance `main` while the same revision continues to serve traffic. [Live revision](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/deployed-revision.txt)
3. Open the sign-in page to try the deployed app. The **Verify staged revision, app and Google OAuth** step checks the served commit, sign-in routes and handoff from Supabase to Google. [Open staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login)

GitHub Releases lists tagged versions. This workflow publishes directly to Firebase, with each deployment recorded in GitHub Deployments. The legacy `Production` and `Preview` deployment names belonged to Vercel. The mobile `preview` and `production` profiles are for building native binaries with Expo. [GitHub Releases](https://github.com/annie2409/TravelApp/releases) · [Mobile build profiles](./mobile/store/README.md#build-profiles-easjson)

## What runs

| Event | Checks and effects |
|---|---|
| PR to `main` changing the app, SQL or staging workflow/scripts | Install frontend dependencies, lint, typecheck, run Jest (including trip presence lifecycle + fuzz and core journey inventory) and build Next.js. Playwright exercises sign-in, unauthenticated core-journey redirects, and randomized nav thrashing in Chrome. Start a local Supabase stack, apply migrations and exercise the SQL suites. Release-script tests cover migration history, deployment checks and notifications. |
| Push to `main` touching the same paths | Run CI, authenticate to Google Cloud, apply pending migrations, deploy the tracked frontend to Firebase, then smoke-test the release. |
| Manual run on `main` | Retry the release or use the explicitly selected one-time migration-history operation. |
| Documentation-only change | The agent harness validates relevant context files. Merging a PR still records it in the changelog. |
| PR / push touching `mobile/**` | Mobile CI installs dependencies, typechecks, runs foundation verification, core journey inventory, trip realtime lifecycle/fuzz checks, and reports Expo Doctor findings. Native Expo GUI / Maestro e2e stays local/manual (not in PR CI). [Mobile CI](https://github.com/annie2409/TravelApp/actions/workflows/mobile.yml) · [Mobile build setup](./mobile/store/README.md) |

Releases are serialized. Google account selection and consent remain interactive.

Activity budget currencies require the additive database migration before either client writes currency codes. Older clients can still save other changes, but their budget changes are ignored to protect the stored pair. Verify the currency-aware web release before distributing native editing. Once coded budgets exist, retain currency-aware web rendering during rollback; an older web build would incorrectly label every amount with a dollar sign.

## Firebase App Hosting

Project `travel-app-505913` hosts backend `wandersync-staging` in `asia-southeast1`. Actions archives the tracked contents of `frontend/` and adds a public release revision before deploying with the Firebase CLI. App Hosting scales between zero and two runtime instances. Select `wandersync-staging` in the console to view its rollout history. [Firebase App Hosting console](https://console.firebase.google.com/project/travel-app-505913/apphosting)

| GitHub Actions setting | Purpose |
|---|---|
| Variable `GCP_WORKLOAD_IDENTITY_PROVIDER` | Google workload identity provider resource for this repository's staging workflow on `main`. |
| Variable `GCP_DEPLOY_SERVICE_ACCOUNT` | Keyless service account used to upload source and deploy App Hosting. |
| Variable `GCP_TERRAFORM_WORKLOAD_IDENTITY_PROVIDER` | WIF provider for [`.github/workflows/terraform.yml`](./.github/workflows/terraform.yml) (PR plan + main apply). |
| Variable `GCP_TERRAFORM_SERVICE_ACCOUNT` | Keyless SA for Terraform against project `travel-app-505913` and the GCS state bucket. |
| Secret `SUPABASE_DB_URL` | PostgreSQL **Session pooler** URI from the existing staging project, port 5432, with the database password percent-encoded. Store it in Actions secrets. The deploy job needs database migration privileges. |

Infra changes under `infra/**` use the Terraform workflow: PR runs
`fmt` / `init` / `validate` / `plan`; merge to `main` runs
`terraform apply -auto-approve`. Operator guide:
[`docs/INFRA.md`](./docs/INFRA.md).

In Firebase, grant the staging backend access to its existing Secret Manager references, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (build-time). Optionally add runtime secrets `YOUTUBE_DATA_API_KEY` (YouTube Data API v3; oEmbed works without it) and `GEMINI_API_KEY` (Gemini Developer API / Firebase AI Logic free Spark path for place+notes extract; heuristic fallback without it). The browser Maps key is restricted to the intended sites. The Google OAuth client secret belongs in Supabase Auth. [App Hosting configuration](https://firebase.google.com/docs/app-hosting/configure) · [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres).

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
