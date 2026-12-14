# Local development guide

One staging environment backs WanderSync. Most developers point local web and
mobile at the **hosted Supabase** project and pull API keys from **GCP Secret
Manager** (`travel-app-505913`). This guide covers full local functionality for
every surface.

Never commit real secrets. Prefer `npm run env:pull`. Do not paste keys into
chat, PRs, or docs.

## Prerequisites

| Tool | Why |
|---|---|
| **Node.js 22** + npm | Frontend + mobile |
| **Google Cloud SDK** (`gcloud`) | `npm run env:pull` from Secret Manager |
| GCP IAM on `travel-app-505913` | At least **Secret Manager Secret Accessor** (`roles/secretmanager.secretAccessor`); Owner/Editor also works |
| **Expo Go** or a dev client | Mobile |
| **Docker**, **Supabase CLI 3.4.0**, and **psql** | Disposable Supabase stack and SQL suites |
| Chrome | Optional Playwright UI tests |

```sh
gcloud auth login
gcloud config set project travel-app-505913
```

## Fast path (recommended — hosted staging data)

```sh
git clone https://github.com/annie2409/TravelApp.git && cd TravelApp
npm run env:pull
npm run setup
npm run dev                 # http://localhost:3000
npm run mobile:dev          # Expo Metro (second terminal)
```

`env:pull` writes gitignored `frontend/.env.local` and `mobile/.env` from Secret
Manager. It never prints secret values. `setup` runs `npm ci` in **frontend**
and **mobile**.

Seed a secret that exists on your machine but not yet in Secret Manager (does
**not** overwrite existing secrets):

```sh
npm run env:pull -- --seed-from-local
```

### What `env:pull` writes (names only)

**`frontend/.env.local`**

| Variable | SM secret | Need for full features? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | same | **Required** to boot |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same | **Required** to boot |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | same | Maps JS / Places / Directions; empty → maps degrade |
| `YOUTUBE_DATA_API_KEY` | same | YouTube Data API v3; without it extract uses oEmbed |
| `GEMINI_API_KEY` | same | Gemini free-tier place notes / day-stop notes; heuristic fallback without it |
| `GEMINI_MODEL` | *(optional, not in SM)* | Defaults to `gemini-3.5-flash-lite` |

**`mobile/.env`**

| Variable | Source | Need for full features? |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | SM `NEXT_PUBLIC_SUPABASE_URL` | **Required** to boot |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | SM `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Required** to boot |
| `EXPO_PUBLIC_WEB_ORIGIN` | SM if present, else staging App Hosting URL | YouTube extract + My Maps URL import (calls web API routes) |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | SM `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Android MapView; empty → map UI degrades (never mount without it) |

Implementation: [`scripts/env-pull.mjs`](../scripts/env-pull.mjs).

## Frontend (Next.js)

```sh
npm run dev
# or: npm --prefix frontend run dev -- --port 3000
```

Open [http://localhost:3000](http://localhost:3000). Sign-in callback is
`/login/verify` on the **same origin** (`window.location.origin`).

Useful checks:

```sh
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend test -- --runInBand
npm run build
npm --prefix frontend run test:ui   # Chrome required
```

## Mobile (Expo)

### Expo development server (Expo Go)

```sh
npm run mobile:dev
# iOS Simulator example (avoid clashing with other Metro apps on 8081):
# cd mobile && npx expo start --port 8082 --localhost --go
```

Day-to-day local loop uses **Expo Go** (root scripts wrap `expo start --go`).
A custom development build is optional via EAS (`mobile/eas.json` profile
`development`) or `npm --prefix mobile run android:device` after native tooling
is installed — not required for normal JS iteration.

- Auth uses Supabase Auth → Google (no separate mobile Google SDK).
- Deep link callback: `wandersync://login/callback` (must be allowlisted — see Auth below).
- YouTube / My Maps URL import posts to `${EXPO_PUBLIC_WEB_ORIGIN}/api/...`.
  For imports against **your** local Next server, set
  `EXPO_PUBLIC_WEB_ORIGIN=http://localhost:3000` in `mobile/.env` (and keep
  web running). Default after `env:pull` is the staging hosted origin.

Store / EAS builds are separate: [`mobile/store/README.md`](../mobile/store/README.md).

### Physical devices

Keep phone Wi‑Fi on (not airplane mode) and on the **same LAN** as the Mac so
the device can reach Metro; use `npx expo start --go --tunnel` only if LAN fails.
The native Android USB workflow below uses `adb reverse` instead of LAN.

**Android (USB + Expo Go) — yes**

1. Enable **Developer options → USB debugging**; accept the “trust this computer”
   prompt; install [Expo Go](https://expo.dev/go) on the phone.
2. Install Android platform-tools so `adb` is on your `PATH`, then:

```sh
adb devices                          # expect device (not unauthorized)
npm run mobile:dev                   # or: npm run mobile:android
# npm run mobile:android → expo start --android --go
```

**Android phone — native development client (USB)**

An Android **debug** build loads JavaScript from Metro. It can work in a
simulator and still show **Unable to load script** on a phone when Metro is
stopped or the USB port is not forwarded. The development profile includes
`expo-dev-client` for selecting and reconnecting to Metro.

Use Node 22.13+ (matching CI), install Android SDK Platform-Tools, enable USB
debugging on the phone, connect a data-capable USB cable, and accept the
phone's USB debugging prompt. Then, from the repository root:

```sh
npm --prefix mobile ci
npm run env:pull
npm --prefix mobile run android:device
```

Select the physical phone. This rebuilds and installs the native development
client and starts Metro. Keep that terminal running. For an already installed
development client, reconnect it explicitly:

```sh
adb devices                         # phone must show as device, not unauthorized
npm run mobile:android:reverse      # or: adb -s PHONE_SERIAL reverse tcp:8081 tcp:8081
cd mobile
npx expo start --dev-client --localhost --port 8081 --clear
```

Open WanderSync and select the local development server. Repeat port forwarding
after reconnecting USB. If Metro uses another port, forward that port and pass
it to `expo start`. A phone's `localhost` points to the phone; `adb reverse`
forwards it to Metro.

**Android standalone release (untethered testing)**

Debug native builds load JS from Metro. Unplugging USB (or losing
`adb reverse`) shows the red **Unable to load script** screen because the app
looks for `localhost:8081`.

For cable-free testing, install a **release** APK with the JS bundle embedded
(same `EXPO_PUBLIC_*` values from `mobile/.env` / `npm run env:pull`; no secrets
are printed). Local release signing reuses the existing Android **debug**
keystore already under `mobile/android/` — no new keys are created or committed:

```sh
npm run mobile:android:release -- --install --device <SERIAL>
# or build only: npm run mobile:android:release
```

Then unplug, force-stop, and open **WanderSync**. It should cold-start to the
login screen without Metro. OAuth still uses `wandersync://login/callback` and
the same Supabase project as debug.

For an EAS-hosted preview APK (self-contained, uses the EAS `preview`
environment), from `mobile/`:

```sh
npm ci
npm run build:android:preview
```

Install the APK from the build link. If Android reports a signing conflict with
an old debug installation, uninstall that build and retry. Close Metro,
disconnect USB, then launch the preview APK — it must reach login without the
red bundle error. Preview uses `:app:assembleRelease` so JavaScript and assets
are bundled.

**Android debug — keep Metro connected**

1. **USB port forward** (preferred while cabled):

```sh
npm run mobile:android:reverse
# or: npm run mobile:android:reverse -- --device <SERIAL>
```

Re-run after replug — `adb reverse` does not survive disconnects.

2. **Same Wi‑Fi LAN**: phone and Mac on one network; in the app’s dev menu
   (shake) set the bundler to `http://<mac-lan-ip>:8081` (Metro must be
   listening, which `expo start` does on `0.0.0.0`).

**iOS (physical + Expo Go) — yes over Wi‑Fi**

1. Install Expo Go from the App Store.
2. `npm run mobile:dev`, then open the project in Expo Go (QR / recently
   opened). Root `npm run mobile:ios` targets the **simulator**, not a phone.

Optional native install on a cable-connected iPhone (Xcode + Apple Developer
**team** / provisioning for `com.wandersync.mobile`; paid membership required
for durable device installs — see [`TEST_FLIGHT_AND_STORE_STEPS.md`](../TEST_FLIGHT_AND_STORE_STEPS.md)):

```sh
cd mobile && npx expo run:ios --device
```

`expo-dev-client` is included for native development builds. The normal
`mobile:dev`, `mobile:android`, and `mobile:ios` commands explicitly select
Expo Go. For the native USB workflow, use `android:device` and
`expo start --dev-client` as described above.

## Auth / OAuth redirects

Provider credentials live only in the **Supabase Auth** dashboard (never in
repo env files). Staging GCP project for the Google Web client:
`travel-app-505913`.

**Google Cloud — Authorized redirect URI** (Supabase hosted callback):

```text
https://sbechhqaapdxqutrjtqt.supabase.co/auth/v1/callback
```

**Supabase → Authentication → URL Configuration → Redirect URLs** must include:

```text
https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify
http://localhost:3000/login/verify
wandersync://login/callback
exp://**/--/login/callback
```

`wandersync://` is for store / `expo run:*` builds. **Expo Go** returns through
`exp://<metro-host>/--/login/callback` (USB reverse often uses `127.0.0.1`).
Expo Go SDK 58 may report `executionEnvironment: bare`; the app detects Expo Go
via `expoGoConfig` / `storeClient` / `exp://` linking URI (not `expoVersion`
alone) and builds `exp://` explicitly. Native `expo run:*` / store builds always
use `wandersync://login/callback`. Without the `exp://` allowlist entry, Expo Go
Google OAuth never returns to the app. Details:
[`supabase/README.md`](../supabase/README.md#social-sign-in). Consent screen
branding: [`GOOGLE_OAUTH_CONSENT_BRANDING.md`](../GOOGLE_OAUTH_CONSENT_BRANDING.md).

## Feature matrix (what each key unlocks)

| Feature | Where | Needs | Without it |
|---|---|---|---|
| Auth, trips, chat, voting, places CRUD | Web + mobile | Supabase URL + publishable key | App will not authenticate / load data |
| Google Maps map / Places / Directions | Web (browser key) | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Map UI / directions degrade |
| Google Maps Takeout / KML / CSV import | Web (+ mobile uploads) | Auth + Supabase; no Maps key for file parse | File import still works |
| My Maps public `mid=` URL import | Web route; mobile via `EXPO_PUBLIC_WEB_ORIGIN` | Auth + reachable web origin | URL import fails |
| YouTube → place candidates | `POST /api/youtube/extract` | Optional `YOUTUBE_DATA_API_KEY`; optional `GEMINI_API_KEY` | oEmbed + heuristics |
| Day-route planner | Web + mobile client solver | Coords on stops; Maps helps travel times | Algorithmic plan with estimates / warnings |
| Day-stop AI notes | `POST /api/ai/day-stop-notes` | `GEMINI_API_KEY` | Soft-fail; empty notes |
| Calendar + ICS export | Web FullCalendar + mobile day strip | Auth + itinerary data only | — (no extra env) |

If `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is missing from Secret Manager, create a
**browser-restricted** key (Maps JavaScript, Places, Directions), put it in
`frontend/.env.local`, then `npm run env:pull -- --seed-from-local`. Restrict
HTTP referrers to `http://localhost:3000/*` and the staging origin.

## Supabase: hosted vs local CLI

### Hosted (default)

`env:pull` points both apps at the shared staging project. Same accounts and
trips as [staging web](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login).
Do **not** run destructive SQL or test fixtures against hosted data.

### Disposable Supabase (migrations, authorization, and activity tests)

Start your local Docker daemon first. `docker info` must report a server, not
just a client. On macOS with Docker Desktop, `docker desktop start` starts it.
Put `psql` and the [Supabase CLI 3.4.0 release binary](https://github.com/supabase/cli/releases/tag/v3.4.0)
for your OS and architecture on `PATH`. This is the same CLI version as CI;
check the archive against the release's `checksums.txt` before extracting it.
No global install, Supabase login, project link, or `env:pull` is needed.

From the repository root, in Bash or Zsh:

```sh
scratch=$(mktemp -d)
stack="$scratch/stack"
bash scripts/local-supabase.sh start "$stack"
bash scripts/local-supabase.sh test "$stack"
```

Start copies the current worktree's migrations, applies them to a fresh
PostgreSQL 17 database, and leaves Auth, PostgREST, Realtime and Mailpit running.
Test runs every repository SQL suite against that stack. Its API (54321),
database (54322) and mail inbox (54324) bind to loopback. Only one stack using
these ports can run at once. Use a clean worktree and local-only test accounts;
no real accounts or trips belong in this stack.

To run the apps against it, use `bash scripts/local-supabase.sh status "$stack"`
to recover the local API URL and **publishable** key. Do not use an admin key
in either client. Pass the settings to the dev servers without editing staging
configuration. With Node 22 and the client dependencies installed:

```sh
# Web terminal (open http://localhost:3000):
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='<local publishable key>' npm run dev

# Mobile terminal (iOS Simulator on the same Mac):
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY='<local publishable key>' \
  npm --prefix mobile run dev -- --localhost --port 8082
```

Use email magic links, not Google sign-in. Open the links in the local
[Mailpit inbox](http://127.0.0.1:54324). Open the web link in the browser and
copy the mobile link into the simulator so the callback opens the app there.
Create a trip and an activity in one client, open the trip in the other, and
check that an edit survives a refresh. For a permissions check, use a separate
account without trip membership; it should not see or update the activity.
This loopback setup does not serve a physical phone over Wi-Fi.

Stop both dev servers when done. Then discard only this stack and its data:

```sh
bash scripts/local-supabase.sh stop "$stack" && rm -rf -- "$scratch"
```

To test another migration revision, stop the current stack and start again
with a new temporary directory. Do not use a linked or hosted reset.

## Optional: Firebase App Hosting notes

Staging frontend: backend `wandersync-staging`, project `travel-app-505913`,
region `asia-southeast1`. Bindings in [`frontend/apphosting.yaml`](../frontend/apphosting.yaml):

- Build: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Runtime: `YOUTUBE_DATA_API_KEY`, `GEMINI_API_KEY`

Local `env:pull` reuses those Secret Manager names. Maps browser key is **not**
an App Hosting runtime secret (client-side). Releases and smoke tests:
[`CI_CD.md`](../CI_CD.md).

## Verify you have “full” local functionality

1. Web login (Google or magic link) → dashboard → open a trip.
2. Places library: add a place; optional Takeout/KML import.
3. Map tab: pins render when Maps key is set.
4. YouTube import: paste a public video URL; candidates appear (Gemini notes if key present).
5. Plan day route on a day with coordinated stops; optional AI notes after apply.
6. Calendar view + ICS export / share.
7. Mobile: same account via Expo; trip workspace, calendar strip, imports via `EXPO_PUBLIC_WEB_ORIGIN`.

## Related docs

| Doc | Topic |
|---|---|
| [README.md](../README.md) | Short clone → run |
| [TECH_STACK.md](./TECH_STACK.md) | Full stack inventory + diagrams |
| [supabase/README.md](../supabase/README.md) | Auth + schema |
| [CI_CD.md](../CI_CD.md) | Staging release / App Hosting secrets |
| [INFRA.md](./INFRA.md) | Terraform init/import/plan/apply (GCP + optional Supabase) |
| [Architecture.md](../Architecture.md) | Runtime layers |
| [mobile/store/README.md](../mobile/store/README.md) | EAS / store |
| [GOOGLE_OAUTH_CONSENT_BRANDING.md](../GOOGLE_OAUTH_CONSENT_BRANDING.md) | Consent screen naming |
