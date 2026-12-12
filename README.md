# WanderSync

Plan trips together with shared itineraries, chat, voting, saved places, comments and activity notifications.

[Open WanderSync staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login) · [Deployment history](https://github.com/annie2409/TravelApp/deployments) · [Verify a release](./CI_CD.md#verify-a-web-release) · [Architecture](./Architecture.md) · [Tech stack](./docs/TECH_STACK.md) · [Design system](./docs/DESIGN_SYSTEM.md) · [Supabase setup](./supabase/README.md)

See also: [Google OAuth consent branding](./GOOGLE_OAUTH_CONSENT_BRANDING.md) (operator: App name in Google Cloud — do not hardcode the temporary product name).

## Run locally

**Full guide (every component):** [docs/LOCAL_DEV.md](./docs/LOCAL_DEV.md) — frontend, mobile, hosted vs local Supabase, Auth redirects, Maps, YouTube, Gemini, day-route, calendar, `env:pull`, App Hosting notes.

**GCP / Terraform:** [docs/INFRA.md](./docs/INFRA.md) · [`infra/`](./infra/) — adopt Secret Manager shells + App Hosting IAM (import first; no secret values in git).

Install Node.js 22, npm, and the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install) (`gcloud`). From the repository root:

```sh
gcloud auth login
gcloud config set project travel-app-505913
npm run env:pull
npm run setup
npm run dev                 # http://localhost:3000
npm run mobile:dev          # Expo (second terminal)
```

`npm run env:pull` writes gitignored `frontend/.env.local` and `mobile/.env` from Secret Manager on `travel-app-505913` (needs Secret Accessor or broader). It never prints secret values. `npm run setup` installs frontend **and** mobile (`npm ci`).

Allowlist `http://localhost:3000/login/verify`, `wandersync://login/callback`, and `exp://**/--/login/callback` (Expo Go) under Supabase Auth redirect URLs if missing. [Auth setup](./supabase/README.md#social-sign-in) · [Local guide](./docs/LOCAL_DEV.md).

```sh
npm run env:pull -- --seed-from-local   # create missing SM secrets from local values only
```

## Develop and test

| Area | Location or command |
|---|---|
| Next.js App Router, components and Zustand stores | `frontend/src/` |
| Typed data access and private Realtime subscriptions | `frontend/src/lib/supabase*.ts` |
| PostgreSQL tables, RPCs and row-level security | `supabase/migrations/` |
| Database authorization and trip collaboration tests | `supabase/tests/` |
| Frontend typecheck, lint and tests | `npm --prefix frontend run typecheck`, `npm --prefix frontend run lint`, `npm --prefix frontend test -- --runInBand` |
| Production build | `npm run build` |
| Browser sign-in test against the built app | `npm --prefix frontend run test:ui` (requires Chrome) |

GitHub Actions tests the frontend and SQL on pull requests. After release-related changes merge to `main`, it applies migrations to the shared Supabase project and deploys the web app to Firebase staging. [Main release runs](https://github.com/annie2409/TravelApp/actions/workflows/deploy.yml?query=branch%3Amain) · [Deployment and failure notifications](./CI_CD.md#failure-and-recovery).
