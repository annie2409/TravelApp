# WanderSync tech stack

Complete inventory of what this repository actually runs. Prefer this page for
“what technologies do we use?”; see [Architecture.md](../Architecture.md) for
behavioral design, [LOCAL_DEV.md](./LOCAL_DEV.md) for day-to-day setup, and
[INFRA.md](./INFRA.md) / [CI_CD.md](../CI_CD.md) for operators.

**Not in this repo today:** Cloudflare edge, Vercel hosting, a separate Express
API, or Detox/Maestro e2e in CI. Do not assume those from older branches or
external notes.

---

## 1. High-level overview

WanderSync is a **collaborative trip planner** with:

| Surface | Stack | Hosting / runtime |
|---|---|---|
| Web app | Next.js 15 (App Router) + React 19 + Tailwind + Zustand | Firebase App Hosting (`wandersync-staging`, `asia-southeast1`) |
| Mobile app | Expo ~58 (Router) + React Native + Zustand | Expo Go / EAS builds (`mobile/eas.json`) |
| Backend data & auth | Supabase Auth + PostgreSQL (PostgREST, RPCs, RLS) + Realtime | Hosted Supabase project `sbechhqaapdxqutrjtqt` |
| AI / media helpers | Next.js route handlers on App Hosting | Gemini Developer API + optional YouTube Data API |
| Maps | Google Maps JS / Places / Directions (web); `react-native-maps` (mobile) | Browser / native Maps keys |
| Secrets | GCP Secret Manager | Project `travel-app-505913` |
| IaC | Terraform ≥ 1.5 (Google + optional Supabase providers) | GCS state + Actions plan/apply |
| CI | GitHub Actions | Frontend/SQL deploy, Mobile CI, Terraform, CodeQL, agent harness |

One **staging** web environment is the shared release target. Local web and
mobile usually point at the same hosted Supabase project.

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web["Next.js web<br/>frontend/"]
    Mobile["Expo / React Native<br/>mobile/"]
  end

  subgraph gcp [GCP travel-app-505913]
    AH["Firebase App Hosting<br/>wandersync-staging<br/>asia-southeast1"]
    SM["Secret Manager"]
    TF["Terraform state<br/>gs://…-terraform-state"]
  end

  subgraph supabase [Supabase]
    Auth["Auth<br/>Google OAuth + magic link"]
    DB["PostgreSQL<br/>RLS + RPCs"]
    RT["Realtime<br/>private trip/user channels"]
  end

  subgraph google_apis [Google APIs]
    Maps["Maps / Places / Directions"]
    YT["YouTube Data API v3<br/>(optional)"]
    Gemini["Gemini Developer API<br/>gemini-3.5-flash-lite"]
  end

  Web --> AH
  Mobile -->|"Supabase JS + deep links"| Auth
  Mobile -->|"YouTube / My Maps import"| AH
  AH --> Auth
  AH --> DB
  AH --> RT
  Web --> Auth
  Web --> DB
  Web --> RT
  Web --> Maps
  Mobile --> Maps
  AH --> YT
  AH --> Gemini
  AH --> SM
  TF -.->|"plan / apply"| SM
```

### Request paths (web)

```mermaid
sequenceDiagram
  participant Browser
  participant AppHosting as Firebase App Hosting
  participant Supabase
  participant Google as Google APIs

  Browser->>AppHosting: SSR / static / RSC
  Browser->>Supabase: Auth session + PostgREST / RPC
  Browser->>Supabase: Realtime subscribe (private channels)
  Browser->>Google: Maps JS (browser key)
  Browser->>AppHosting: POST /api/youtube/extract
  AppHosting->>Google: YouTube Data API or oEmbed
  AppHosting->>Google: Gemini generateContent (optional)
  Browser->>AppHosting: POST /api/ai/day-stop-notes
  Browser->>AppHosting: POST /api/maps/import-list
```

---

## 2. Clients

### 2.1 Web (`frontend/`)

| Piece | Choice |
|---|---|
| Framework | **Next.js 15.5** App Router (`frontend/src/app/`) |
| UI | React 19, **Tailwind CSS 3**, FullCalendar, `@dnd-kit` |
| State | **Zustand** stores (`frontend/src/lib/stores/`) |
| Data access | `@supabase/supabase-js` via `supabaseApi.ts` / `supabaseRealtime.ts` |
| Maps | `@react-google-maps/api`, `@googlemaps/js-api-loader` |
| Node | **22.x** (`engines` in `frontend/package.json`) |
| Deploy config | `frontend/apphosting.yaml` (build + runtime secrets) |

Pages cover login/verify, dashboard, places library, trip workspace (itinerary,
map, chat/comments, voting, calendar). Feature UI lives under
`frontend/src/components/`; typed API façade is `frontend/src/lib/api.ts`.

Server-only route handlers (never expose secret keys to the browser):

| Route | Role |
|---|---|
| `/api/youtube/extract` | Video metadata → place candidates (+ Gemini notes when keyed) |
| `/api/ai/day-stop-notes` | Optional Gemini fill for empty day-stop notes |
| `/api/maps/import-list` | My Maps / list URL import for authenticated callers |

### 2.2 Mobile (`mobile/`)

| Piece | Choice |
|---|---|
| Runtime | **Expo ~58** managed workflow |
| Navigation | **Expo Router** (`mobile/app/` + feature screens) |
| UI / motion | React Native 0.88, Reanimated 4, SVG, shared theme tokens |
| State | Zustand 5 |
| Auth | Supabase Auth + `expo-auth-session` / secure store; `wandersync://login/callback` (store/dev) or Expo Go `exp://…/--/login/callback` |
| Maps | `react-native-maps` |
| Offline | AsyncStorage-backed active-trip read (feature slice) |
| Builds | EAS profiles in `mobile/eas.json`; store notes in `mobile/store/` |

Mobile talks to **Supabase directly** for auth and data. Features that need
server route handlers (YouTube extract, My Maps URL import) call
`${EXPO_PUBLIC_WEB_ORIGIN}/api/...` (staging App Hosting by default after
`npm run env:pull`).

```mermaid
flowchart LR
  subgraph mobile [mobile/]
    Screens[Expo Router screens]
    Lib[lib / features / theme]
    Screens --> Lib
  end
  Lib --> SB[(Supabase)]
  Lib -->|"EXPO_PUBLIC_WEB_ORIGIN"| WebAPI["App Hosting /api/*"]
```

---

## 3. API / backend boundary

There is **no standalone Node API service** in-repo. The “backend” is:

1. **Supabase** — Auth, Postgres schema/RLS/RPCs, Realtime (primary app API).
2. **Next.js route handlers** on App Hosting — thin server-only helpers that need
   secret keys (YouTube, Gemini, some map imports).
3. **Database functions** — multi-row workflows (create/join trip, votes, reorder,
   unread positions) live in `supabase/migrations/`.

Authorization is enforced in PostgreSQL (RLS + grants), not in a custom BFF.
Clients call RPCs such as `my_profile` after Supabase Auth establishes a session.

Google OAuth: provider credentials stay in the **Supabase Auth** dashboard.
Apps use PKCE; web completes on `/login/verify`. See
[supabase/README.md](../supabase/README.md#social-sign-in).

---

## 4. Data layer (Supabase)

| Concern | Implementation |
|---|---|
| Schema | Ordered SQL in `supabase/migrations/` |
| Access control | Row-level security + explicit grants |
| App identity | `users.authId` ↔ Supabase Auth user; `my_profile` RPC |
| Collaboration | Private Realtime trip/user channels; triggers broadcast invalidations |
| Local / CI DB | Supabase CLI ~3.4.0 + Docker; SQL suites in `supabase/tests/` |
| Hosted project | Ref `sbechhqaapdxqutrjtqt` (staging) |

```mermaid
flowchart TB
  Client[Web or mobile client]
  Auth[Supabase Auth]
  API[PostgREST + RPCs]
  PG[(PostgreSQL + RLS)]
  RT[Realtime]
  Client --> Auth
  Client --> API --> PG
  PG -->|triggers| RT --> Client
```

Terraform does **not** own schema. Optional `enable_supabase=true` may manage
Auth site/redirect URLs only ([INFRA.md](./INFRA.md)).

---

## 5. AI and media integrations

| Integration | Where | Secret / key | Fallback |
|---|---|---|---|
| **Gemini** place notes / day-stop notes | `geminiServer.ts` → Generative Language API | `GEMINI_API_KEY` (App Hosting **runtime**; also local via Secret Manager) | Heuristic parse / soft-fail empty notes |
| Default model | `gemini-3.5-flash-lite` (override `GEMINI_MODEL`) | — | — |
| **YouTube** metadata | `/api/youtube/extract` | `YOUTUBE_DATA_API_KEY` (runtime, optional) | oEmbed |
| **Google Maps** (web) | Browser Maps JS | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (local/SM; not App Hosting runtime) | Map UI degrades |
| Maps Takeout / KML / CSV | Client + parsers | Auth only | — |
| Day-route planner | Client algorithmic (`planDayRoute`) | Maps helps travel times | Estimates / warnings |

Keys never ship in client bundles for Gemini/YouTube. Free-tier Gemini calls
must tolerate 429 → fallback.

```mermaid
flowchart LR
  UI[Confirm candidates UI]
  Extract["/api/youtube/extract"]
  YT[YouTube Data API / oEmbed]
  G[Gemini JSON extract]
  DB[(place_lists / itinerary)]
  UI --> Extract
  Extract --> YT
  Extract --> G
  UI --> DB
```

---

## 6. Infrastructure and CI/CD

### 6.1 GCP / Firebase

| Resource | Role |
|---|---|
| Project `travel-app-505913` | Staging GCP home |
| Firebase App Hosting backend `wandersync-staging` | Serves Next.js; region `asia-southeast1` |
| Secret Manager | Secret *shells* + versions for App Hosting and `npm run env:pull` |
| Workload Identity Federation | Keyless GitHub → GCP for deploy and Terraform |

App Hosting bindings (`frontend/apphosting.yaml`):

- **Build:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- **Runtime:** `YOUTUBE_DATA_API_KEY`, `GEMINI_API_KEY`
- Scale: `minInstances: 0`, `maxInstances: 2`

### 6.2 Terraform (`infra/`)

Manages (import-first; never `destroy` staging):

- Required Google APIs (`disable_on_destroy = false`)
- Secret Manager secret resources (names only)
- App Hosting compute/agent IAM on those secrets
- Optional Supabase Auth URL settings

**Remote state:** GCS bucket `travel-app-505913-terraform-state`, prefix `infra`.

**CI** (`.github/workflows/terraform.yml`):

| Event | Jobs |
|---|---|
| PR touching `infra/**` | `fmt -check` → `init` → `validate` → `plan` (artifact) |
| Push to `main` touching `infra/**` | `apply -auto-approve` after fmt/validate/plan |
| Manual `workflow_dispatch` | Plan path |

Auth via GitHub vars `GCP_TERRAFORM_WORKLOAD_IDENTITY_PROVIDER` and
`GCP_TERRAFORM_SERVICE_ACCOUNT` (separate WIF provider from staging deploy).

### 6.3 Application release CI

| Workflow | Purpose |
|---|---|
| `deploy.yml` (Staging CI/CD) | PR: lint, typecheck, Jest, Next build, Playwright, SQL tests. Main: migrate hosted DB → deploy App Hosting → smoke/OAuth checks |
| `mobile.yml` | Typecheck + foundation / journey / realtime fuzz scripts; Expo doctor (advisory) |
| `terraform.yml` | Plan on PR / apply on main (above) |
| `codeql.yml` | JS/TS CodeQL (advisory) |
| `agent-harness.yml` | Agent context checks on PR; changelog record on merge |

```mermaid
flowchart LR
  PR[Pull request] --> FE[Frontend checks + Playwright]
  PR --> SQL[Local Supabase SQL suites]
  PR --> TFPlan[Terraform plan]
  PR --> Mob[Mobile CI if mobile/**]
  Main[Push main] --> Migrate[Apply SQL migrations]
  Migrate --> Deploy[Firebase App Hosting]
  Deploy --> Smoke[Revision + OAuth smoke]
  Main --> TFApply[Terraform apply]
```

Root helpers: `npm run env:pull` (Secret Manager → gitignored env files),
`npm run setup`, `npm run agent:context` / `agent:check`.

---

## 7. Testing

| Layer | Tools | Notes |
|---|---|---|
| Web unit / component | Jest + React Testing Library | `frontend/src/__tests__/` |
| Web realtime fuzz / journeys | Jest suites + Playwright browser journeys | `test:fuzz`, `test:journeys` |
| Web e2e | **Playwright** (`@playwright/test`, Chrome channel) | `frontend/e2e/*.browser.ts` via `npm run test:ui` |
| Mobile layout (web) | Playwright at **390×844** and **430px** viewports | `e2e/mobile-layout.browser.ts` + `helpers/mobileAuth.ts` |
| Mobile foundation | Node scripts under `mobile/scripts/` | Wired as `npm test` in Mobile CI |
| Database | `supabase/tests/*.sql` | Member vs non-member, collab, votes, notifications |
| Staging smoke | `scripts/staging/*` in deploy workflow | Served revision + sign-in handoff |

Playwright boots the production Next server on `127.0.0.1:43317`
(`frontend/playwright.config.ts`). Native Expo GUI / Maestro e2e is **not** in
PR CI.

---

## 8. Repo map (where to look)

| Path | Contents |
|---|---|
| `frontend/` | Next.js web app + App Hosting config + Playwright |
| `mobile/` | Expo app + EAS + store packaging docs |
| `supabase/` | Migrations, config, SQL tests, Auth notes |
| `infra/` | Terraform (GCP secrets/IAM + optional Supabase Auth URLs) |
| `scripts/` | `env-pull`, staging release helpers, agent harness |
| `.github/workflows/` | Deploy, mobile, terraform, CodeQL, harness |
| `docs/` | LOCAL_DEV, INFRA, this TECH_STACK, agent-harness |
| `change_log/` | Reviewed journal of merged changes |
| `Architecture.md` / `CI_CD.md` / `PRODUCT_SPEC.md` | Design, release ops, product |

---

## Related reading

- [Architecture.md](../Architecture.md) — runtime behavior and mobile reference notes
- [LOCAL_DEV.md](./LOCAL_DEV.md) — env keys and full local matrix
- [INFRA.md](./INFRA.md) — Terraform import/plan/apply
- [CI_CD.md](../CI_CD.md) — staging verify and recovery
- [supabase/README.md](../supabase/README.md) — Auth redirects and schema
- [mobile/store/README.md](../mobile/store/README.md) — EAS / store

### Location suggestions

Web destination, itinerary, suggestion, and saved-place address fields share
`PlaceSearch`. It uses the Google Places Autocomplete Data API when configured
and falls back to Photon worldwide OpenStreetMap search. Native forms share
`LocationSearch` and use Photon. Queries are debounced and cached briefly,
and results carry coordinates without inventing a Google Place ID. The UI
shows the relevant Google or OpenStreetMap attribution. Photon requests go to
`https://photon.komoot.io/api/`; its public endpoint permits moderate use and
can throttle requests. Both clients preserve manual entry on lookup failure.
