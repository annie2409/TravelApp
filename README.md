# WanderSync

Plan trips together with shared itineraries, chat, voting, saved places, comments and activity notifications.

[Open WanderSync staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login) · [Deployment history](https://github.com/annie2409/TravelApp/deployments) · [Verify a release](./CI_CD.md#verify-a-web-release) · [Architecture](./Architecture.md) · [Supabase setup](./supabase/README.md)

See also: [Google OAuth consent branding](./GOOGLE_OAUTH_CONSENT_BRANDING.md) (operator: App name in Google Cloud — do not hardcode the temporary product name).

## Run locally

Install Node.js 22 and npm. From the repository root:

```sh
npm run setup
```

Setup creates `frontend/.env`. Set the Supabase project URL and its publishable key there, then run `npm run dev` and open `http://localhost:3000`. When using a local Supabase stack, apply the checked-in SQL migrations and use the URL and public key printed by its CLI. A frontend pointed at the hosted project uses the same accounts and trips as staging.

The optional Maps browser key enables the Google Maps JavaScript, Places and Directions APIs. Restrict the key to the intended website origins. Supabase Auth handles Google OAuth and email magic links. [Provider and callback setup](./supabase/README.md#social-sign-in).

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
