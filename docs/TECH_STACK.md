# WanderSync Tech Stack

This document describes WanderSync's current stack as merged on `main`, from system context to implementation-level boundaries.

## Executive architecture overview

WanderSync is a TypeScript monorepo with one shared staging environment:

- **Frontend runtime:** Next.js App Router app in `frontend/`, deployed to **Firebase App Hosting** (`asia-southeast1`).
- **Core backend platform:** **Supabase** (Auth, Postgres APIs/RPC, private Realtime channels).
- **Infrastructure as code:** **Terraform** in `infra/` manages GCP API enablement, Secret Manager secret shells, and App Hosting secret IAM.
- **External integrations:** Google OAuth (via Supabase Auth), Google Maps, YouTube Data API (optional), Gemini Developer API (optional).
- **Delivery and quality gates:** GitHub Actions for frontend/db checks, staging deploy, mobile checks, Terraform plan/apply, CodeQL SAST, and agent-harness consistency.

## System context diagram

```mermaid
flowchart LR
  U[Users in browser] --> FE[Next.js frontend on Firebase App Hosting]

  FE --> SB_AUTH[Supabase Auth]
  FE --> SB_DB[Supabase Postgres API and RPC]
  FE --> SB_RT[Supabase Realtime private channels]

  SB_AUTH --> GOOG[Google OAuth provider]

  FE --> MAPS[Google Maps APIs]
  FE --> YT[YouTube Data API v3 optional]
  FE --> GEM[Gemini Developer API optional]

  GH[GitHub Actions] --> APPHOST[Firebase App Hosting deploy]
  GH --> SB_MIG[Supabase migrations apply]
  GH --> TF[Terraform plan and apply]
  TF --> GCP[GCP project travel-app-505913]
  TF --> SM[Secret Manager secret shells and IAM]
  APPHOST --> FE
  SM --> FE
```

## Frontend

### Runtime and framework

- **Framework:** Next.js (App Router) + React + TypeScript (strict mode expected by contribution rules).
- **Styling:** Tailwind utilities, with global styles in `frontend/src/app/globals.css`.
- **State:** Flat Zustand stores for profile/trip/presence and UI coordination.
- **Testing:** Jest + React Testing Library + Playwright browser checks.

### Frontend boundaries

- UI/routes: `frontend/src/app/`
- Shared/feature components: `frontend/src/components/`
- Client-side state and Supabase integration: `frontend/src/lib/`
- App Hosting runtime config: `frontend/apphosting.yaml`

### Frontend environment model

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are build-time App Hosting secrets.
- `YOUTUBE_DATA_API_KEY` and `GEMINI_API_KEY` are runtime-only server-side secrets.
- Secrets are pulled locally through `npm run env:pull` and written to gitignored env files.

## Backend and services

### Supabase as backend platform

- **Auth:** Supabase Auth with Google OAuth callback handling on `/login/verify`.
- **Data APIs:** PostgREST and RPC-backed operations via typed frontend adapters.
- **Authorization:** PostgreSQL grants, RLS policies, and RPC boundaries enforce trip/user access.
- **Realtime:** Private trip and user channels; database triggers broadcast invalidations and notification events.

### Service-side route handlers

Next.js route handlers run on App Hosting runtime and provide server-only integrations:

- `/api/youtube/extract` for video metadata and candidate place extraction.
- `/api/ai/day-stop-notes` optional pass for itinerary notes enrichment.

## Data and storage

### Primary data stores

- **System of record:** Supabase Postgres schema + SQL migrations in `supabase/migrations/`.
- **Policy validation:** SQL tests in `supabase/tests/` for authorized vs unauthorized behavior.
- **Infra metadata state:** Terraform remote state in GCS bucket `travel-app-505913-terraform-state` (prefix `infra`).

### Secret storage

- Secret **values** are not committed to git.
- Terraform manages Secret Manager **secret resources** and IAM bindings.
- Secret versions are added out-of-band (`gcloud` / automation).

## Runtime request flow

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser user
  participant FE as Next.js frontend
  participant SA as Supabase Auth
  participant DB as Supabase Postgres API/RPC
  participant RT as Supabase Realtime
  participant X as External APIs optional

  B->>FE: Open app and authenticate
  FE->>SA: PKCE callback exchange on /login/verify
  SA-->>FE: Session token
  FE->>DB: Query trips, places, itinerary via API/RPC
  DB-->>FE: Authorized rows only (RLS)
  FE->>RT: Subscribe private trip and user channels
  RT-->>FE: Invalidation or presence events
  FE->>DB: Refetch latest authorized data
  FE->>X: Server route optional calls (Maps/YouTube/Gemini)
  X-->>FE: Data or soft failure fallback signal
```

## CI/CD

### Staging app pipeline

- **Workflow:** `.github/workflows/deploy.yml` (`Staging CI/CD`).
- **PR to `main`:**
  - Frontend checks: lint, typecheck, Jest, build, Playwright, staging script tests, advisory audit.
  - Database checks: local Supabase startup, migrations apply, SQL authorization tests, baseline drift test.
- **Push to `main`:**
  - Re-runs checks.
  - Applies pending Supabase migrations to hosted staging DB.
  - Deploys `frontend/` snapshot to Firebase App Hosting.
  - Runs staging smoke verification (revision + app + OAuth path).

### Infrastructure pipeline

- **Workflow:** `.github/workflows/terraform.yml`.
- **PR to `main`:** Terraform `fmt`, `init`, `validate`, `plan`.
- **Push to `main`:** same checks, then `terraform apply -auto-approve`.
- **Auth model:** keyless Workload Identity Federation to GCP via GitHub OIDC.

### Supporting pipelines

- `mobile.yml`: mobile dependency install, typecheck, tests, advisory Expo doctor.
- `codeql.yml`: JS/TS CodeQL on PRs, `main`, and weekly schedule.
- `agent-harness.yml`: context-quality checks + post-merge changelog/context publication.

## CI/CD and Terraform flow diagram

```mermaid
flowchart TD
  PR[Pull request to main] --> RELCHK[deploy.yml frontend and database checks]
  PR --> TFPLAN[terraform.yml fmt validate plan]
  PR --> MCI[mobile.yml when mobile paths changed]
  PR --> AH[agent-harness checks]
  PR --> CQL[codeql analyze]

  MAIN[Push to main] --> RELDEP[deploy.yml migrate Supabase deploy Firebase smoke test]
  MAIN --> TFAPPLY[terraform.yml plan and apply]
  MAIN --> AHPUB[agent-harness publish merged changelog context]
  MAIN --> CQLM[codeql baseline analysis]

  RELDEP --> STAGE[Shared staging environment]
  TFAPPLY --> GCPINFRA[GCP APIs secrets IAM state]
  GCPINFRA --> STAGE
```

## Infrastructure

### Cloud platform

- **Project:** `travel-app-505913`
- **Region:** `asia-southeast1`
- **App runtime scaling:** App Hosting min instances `0`, max instances `2`
- **Managed APIs via Terraform:** service usage, IAM, Secret Manager, Firebase/App Hosting, Cloud Run/Build, Artifact Registry, Storage, YouTube API, Generative Language API.

### IaC ownership boundaries

- Managed by Terraform:
  - Required GCP APIs.
  - Secret Manager secret shells.
  - Secret-level IAM bindings for App Hosting identities.
  - Optional selected Supabase Auth URLs (when explicitly enabled).
- Not managed by Terraform:
  - Supabase schema/RLS/RPC definitions (SQL migration owned).
  - Secret values/versions.
  - Firebase App Hosting backend creation lifecycle.

## Observability and security

### Observability and release safety

- Staging smoke test verifies deployed revision + login path after deploy.
- Failed `main` release opens/updates a GitHub issue for maintainers.
- CI includes path-scoped checks, local DB migration validation, and realtime/journey regression tests.

### Security controls

- Database authorization enforced at Postgres boundary via RLS and grants.
- Workload Identity Federation avoids long-lived GCP keys in CI.
- Secret values remain in Secret Manager / local gitignored files.
- CodeQL runs continuously for SAST; npm audit is surfaced as advisory signal.

## Secret and injection boundary diagram

```mermaid
flowchart LR
  subgraph CI[GitHub Actions runners]
    OIDC[OIDC token] --> WIF[Google Workload Identity Federation]
  end

  WIF --> GCP_SA[Deploy and Terraform service accounts]
  GCP_SA --> SM[Secret Manager]
  GCP_SA --> APPDEP[Firebase App Hosting deploy]

  subgraph APP[App Hosting runtime]
    BUILD[Build phase env]
    RUN[Runtime env]
  end

  SM --> BUILD
  SM --> RUN
  BUILD --> PUB[NEXT_PUBLIC values compiled into client bundle]
  RUN --> SRV[Server route handlers only]

  PUB --> BROWSER[Browser client]
  SRV --> EXT[YouTube and Gemini calls]

  classDef secret fill:#ffe8e8,stroke:#d33,stroke-width:1px;
  class SM,RUN,GCP_SA secret;
```

## Cost controls

- **Runtime scaling cap:** App Hosting max instances set to 2 to limit always-on compute growth.
- **Scale-to-zero:** min instances 0 for idle cost reduction.
- **Path-filtered CI:** expensive workflows only run when relevant paths change.
- **Staged Terraform cadence:** plan on PR, apply only on `main`.
- **Optional AI/YouTube usage:** request paths degrade safely when optional API keys are absent or throttled.
- **No duplicated environments for web:** single shared staging target simplifies operational spend.

## How requests flow

1. User opens the frontend, authenticates via Supabase Auth callback flow.
2. Frontend exchanges auth code via PKCE and stores Supabase session.
3. Data reads/writes go through Supabase APIs/RPCs; Postgres enforces RLS and membership.
4. Realtime channels notify trip/user updates; frontend refetches authorized records.
5. Optional enrichment endpoints call external APIs server-side using runtime secrets.
6. Delivery pipeline publishes new frontend versions and applies DB migrations from `main`.

## Failure and fallback behavior

| Surface | Failure mode | Fallback behavior |
|---|---|---|
| YouTube extract | Missing/invalid key or API issue | Fallback to oEmbed metadata path |
| Gemini enrichment | Missing key, malformed response, or rate limit | Heuristic extraction and/or skip notes pass |
| Realtime channel churn | Rapid subscribe/unsubscribe races | Shared channel lease/zombie-wait patterns avoid duplicate callback failures |
| Staging release | Failed deploy or smoke test | GitHub issue opens/updates; rerun after fix; restore prior frontend rollout if needed |
| Migration baseline reconciliation | Catalog mismatch | Block record/apply until investigated; no destructive reset in workflow |
| Terraform drift or bad plan | Plan reveals unsafe actions | Review on PR before `main`; import-first model and `prevent_destroy` on secrets |

## Related docs

- [Architecture](../Architecture.md)
- [Staging CI/CD](../CI_CD.md)
- [Infrastructure guide](./INFRA.md)
- [Local development and env pull](./LOCAL_DEV.md)
- [Supabase setup](../supabase/README.md)
