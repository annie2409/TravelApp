# WanderSync

Plan trips together with shared itineraries, chat, voting, saved places, comments and activity notifications.

[Open WanderSync staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login) · [Deployment history](https://github.com/annie2409/TravelApp/deployments) · [Verify a release](./CI_CD.md#verify-a-web-release) · [Architecture](./Architecture.md) · [Supabase setup](./supabase/README.md)

See also: [Google OAuth consent branding](./GOOGLE_OAUTH_CONSENT_BRANDING.md) (operator: App name in Google Cloud — do not hardcode the temporary product name).

## Run locally

Install Node.js 22, npm, and the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install) (`gcloud`). From the repository root:

```sh
gcloud auth login
gcloud config set project travel-app-505913
npm run env:pull
npm run setup
npm run dev
```

`npm run env:pull` writes gitignored `frontend/.env.local` and `mobile/.env` from Secret Manager on GCP project `travel-app-505913`. You need project access with Secret Manager Secret Accessor (or Owner/Editor). It never prints secret values.

`npm run setup` installs **frontend** and **mobile** dependencies (`npm ci`). If env files are missing, it copies the `.env.example` placeholders and points you at `env:pull`.

Then open `http://localhost:3000`. Mobile: `npm run mobile:dev` (Expo). When using a local Supabase stack instead of staging, apply the checked-in SQL migrations and use the URL and public key printed by its CLI.

Optional Maps / YouTube / Gemini keys come from Secret Manager when present; without them those features degrade. Supabase Auth handles Google OAuth and email magic links. [Provider and callback setup](./supabase/README.md#social-sign-in).

Seed a missing Secret Manager secret from a value already on your machine (does not overwrite existing secrets):

```sh
npm run env:pull -- --seed-from-local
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
