# WanderSync architecture

**Tech stack (inventory + diagrams):** [docs/TECH_STACK.md](./docs/TECH_STACK.md) — clients, Supabase, AI/Maps, Terraform/CI, and testing. This document focuses on runtime behavior and design.

## 1. Runtime and deployment

WanderSync has one staging environment. Firebase App Hosting runs the Next.js frontend in `asia-southeast1`. The browser uses Supabase Auth, PostgreSQL via PostgREST and RPCs, and private Supabase Realtime channels. Google Maps supplies places, directions and maps. GCP project `travel-app-505913` APIs, Secret Manager secret shells, and App Hosting secret IAM are adopted via Terraform under [`infra/`](./infra/) (GCS remote state; PR plan / main apply via Actions WIF; values stay out of git). Schema remains SQL migrations. [Staging](https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login) · [Release workflow](./CI_CD.md) · [Infra guide](./docs/INFRA.md) · [Tech stack](./docs/TECH_STACK.md).

## 2. Backend and authorization

Schema changes are ordered SQL files in `supabase/migrations/`. The initial migrations preserve the text app IDs of imported profiles and trips. A verified Supabase identity maps to an app profile through `users.authId` and the `my_profile` RPC. PostgreSQL enforces trip membership, ownership and personal data access with row-level security and explicit grants. Changes spanning multiple related rows use database functions, including trip creation, joining, voting and reordering. Trip date changes and activity writes are guarded in PostgreSQL: calendar dates and relative trip days are synchronized when dated, rescheduling preserves each activity’s relative day and wall-clock time, and shortening rejects a range that would leave an activity outside it. Undated drafts may hold unscheduled relative day entries. Existing historical rows are not rewritten on migration.

Google returns to the Supabase Auth callback. The browser exchanges the one-time code with its PKCE verifier on the staging `/login/verify` page. Email magic links use the same page and can be opened in a fresh browser. The SDK owns the signed-in session. Provider credentials stay in Supabase Auth. [Sign-in configuration](./supabase/README.md#social-sign-in).

Profile photos are 320 × 320 JPEG thumbnails cropped on device. The owner-only `save_profile_photo` RPC commits the name and thumbnail together, keeping at most one bounded image per profile in `profile_photos`. The `users.avatar` field holds a versioned `photo:<uuid>` reference or a legacy provider URL. Authenticated clients resolve a reference with `read_profile_photo`. Row-level security permits the owner, fellow trip members and reviewers of a pending join request to read the image. Removal clears both the reference and image. Chat, trip responses and presence carry only the reference.

Database triggers broadcast invalidations for committed changes to private trip and user channels. The browser refetches authorized records. Presence and typing events are scoped to the trip. SQL tests in `supabase/tests/` exercise member/non-member isolation, collaboration, votes, notifications and protected profile fields.

## 3. Frontend

Pages in `frontend/src/app/` implement login, verification, trip creation and joining, saved places, the dashboard and the trip workspace. Components are grouped by feature. Zustand stores hold the current profile, trip data, presence, and `System` / `Light` / `Dark` appearance preference (`themeStore.ts` + pre-paint inline theme script in `layout.tsx`). `frontend/src/lib/api.ts` exposes typed calls backed by `supabaseApi.ts`. `supabaseRealtime.ts` manages subscriptions and refreshes. Tailwind, React and the Next.js App Router provide the UI using the shared Light & Dark WCAG 2.1 AA 3-tier token system documented in [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) (`frontend/src/lib/designTokens.ts` + `frontend/src/app/globals.css`, mirrored 1:1 in `mobile/src/theme/tokens.ts` and `mobile/src/theme/ThemeProvider.tsx`). Jest, React Testing Library and SDK integration tests exercise app behavior.

YouTube inspiration import uses a Next.js route handler at `/api/youtube/extract` (Firebase App Hosting runtime). It loads public video metadata with an optional server-only `YOUTUBE_DATA_API_KEY` (YouTube Data API v3) and falls back to oEmbed. Place candidates and short must-see notes prefer **Gemini Developer API** via server-only `GEMINI_API_KEY` (Firebase AI Logic free / Spark path, default model `gemini-3.5-flash-lite`); heuristic parse is the fallback when the key is missing, the model fails, or free-tier rate limits hit. Day-route planning stays algorithmic (`planDayRoute`); an optional `/api/ai/day-stop-notes` pass may fill empty itinerary `notes` after apply. Keys never ship to the client. Extracted candidates are confirmed in the UI, then saved into user-owned `place_lists` / `place_list_items` (notes → `place_notes.body`) and optionally seeded into an itinerary (`itinerary_items.notes`).

Location autocomplete and Google Maps link resolution share `/api/places/autocomplete` and `/api/places/resolve` alongside client OpenStreetMap (Photon + Nominatim) fallbacks across web (`PlaceSearch`) and mobile (`LocationSearch`). Pasted Google Maps links (full `/maps/place/`, query/`@lat,lng`, and shortened `maps.app.goo.gl` / `goo.gl/maps`) expand safely and auto-fill human-readable names and addresses while storing coordinates and `googlePlaceId` behind the scenes.

Each trip's Saved tab shows the current traveler's private shortlist. Web and mobile derive the same reserved `trip:` list ID from the profile and trip IDs. Existing `place_lists` and `place_list_items` ownership policies keep references private. The general library contains every place. Removing a shortlist entry deletes only its membership, while deleting the original place cascades to its list memberships. These personal lists have no foreign key to trips, so leaving or deleting a trip can leave an inaccessible list in the owner's account.

Web and mobile share the same category rules in their respective `src/lib/placeGroups.ts` files. A saved category takes precedence over provider types and name-based hints. Groups are views over the selected list, so a change in category leaves membership untouched. Opening Plan copies the place name, location, coordinates, provider ID and activity category into an unsaved draft. Only a confirmed activity is shared with collaborators. Private notes, tags and memberships stay in the library. See the [planning study](./docs/TRIP_PLANNING_STUDY.md).

The mobile Expo Sharing extension accepts text and URLs, routes through `/expo-sharing`, and opens the library's Add a Place sheet after sign-in. Paste and share use the same preview request. Google links use the existing resolver. Apple Maps and other providers use embedded labels, addresses and coordinates. Saving to a trip persists the library entry first, then adds its ID to the private list. An interrupted membership write can be retried from the sheet.

Activity timezones and Google Calendar export share canonical pure helpers in `packages/shared/` (`activityTimeZone.ts`, `googleCalendar.ts`), mirrored 1:1 in `frontend/src/lib/` and `mobile/src/lib/`. Activities resolve their IANA timezone offline from coordinates (`@photostructure/tz-lookup`) and place text, fall back to the device/browser IANA timezone before a location is chosen, preserve local wall-clock date/time when location changes, and support manual IANA overrides (`timeZoneManual`). Mobile date and time inputs use `@react-native-community/datetimepicker` behind `mobile/src/lib/datetime/nativePicker.tsx` and `DateTimeField.tsx`.

The trip overview derives per-day stay totals from local wall clocks. Explicit travel times and optional transfer kinds belong to the departing activity and its destination ID. Only a matching ordered pair uses the override. Route planning preserves adjacent timed connections, and the Maps export handles non-road transfers separately. The handbook uses escaped, self-contained HTML for browser printing and Expo Print on device. It excludes budgets, membership details and credentials.

The authenticated `copy_itinerary` RPC creates an independent trip with a new owner, fresh credentials and remapped activity IDs in one transaction. Membership or a valid live share token is required. Link-only readers copy the public itinerary without budgets. Comments, requests, votes, invitations and chats stay on the source.

Whole-trip calendar export uses the mirrored `tripEvents.ts` helper to turn itinerary times into events. Web downloads an iCalendar file. Native Android and iOS use Expo Calendar after the traveler grants access and selects a writable device calendar. The app checks that calendar for matching titles and times within the trip window before inserting events. Calendar data stays on device apart from the calendar provider’s own sync. The export copies locations and notes and does not update or delete existing events.

Trip members set `trips.defaultTransportMode` in Trip settings. The timeline, route planner, Smart sequence, Maps and calendar exports use the mode saved on the departing activity when present. A null `itinerary_items.transportMode` inherits the trip setting. A private trip refresh signals changes to the default. The timeline labels scheduled gaps separately when neither directions nor a distance estimate is available.

The itinerary has one calendar. Web renders the time grid and daily agenda from the same itinerary store. The grid shows clock times, while the agenda follows saved stop order and displays travel between adjacent stops. Native uses the offline itinerary and a date strip over the same stop cards. Undated trips retain numbered days. Calendar route planning uses the same saved and on-demand hours as Smart sequence and asks before applying a new order and visit times.

Smart sequence on web and mobile runs the mirrored day planner independently for each selected day. It keeps saved start times fixed, uses the mode leaving each stop and checks the traveler's private saved hours locally. For dated stops without saved hours, both clients batch distinct Google place IDs through `POST /api/places/hours`. The route passes the user JWT to `reserve_place_hours`, which checks trip membership and eligible IDs and reserves usage before calling Places API (New). The server uses its App Hosting identity. Each action uses date-specific hours for the venue's next seven days and regular hours for later visits. Provider hours are never persisted. Web also makes a bounded number of Directions lookups. Mobile and unavailable routes use mode-specific distance estimates. Only changed positions are sent to the existing `reorder_itinerary` RPC. Undo uses the same write after checking the current order.

## 4. React Native — Reference Architecture (deep research)

> Current repo status: the Expo-managed app lives in `mobile/` (TypeScript,
> Expo Router, theme tokens, auth shell). EAS profiles and Mobile CI live under
> `mobile/eas.json` and `.github/workflows/mobile.yml`; store packaging notes
> are in `mobile/store/`. Trip data, maps, realtime collaboration, and offline
> read remain separate feature slices.

> WanderSync's mobile counterpart should follow this layout. Recommended stack:
> **Expo (managed) or React Native CLI + TypeScript + React Navigation + Zustand or Redux Toolkit + React Query + Reanimated.**

### 4.1 Recommended Folder Layout

```
mobile/
├── App.tsx                       # Root, providers, navigation container
├── app.json / app.config.ts      # Expo config (or ios/, android/ for bare RN)
├── src/
│   ├── api/                      # Typed client (axios/ky), interceptors, endpoints
│   ├── assets/                   # Fonts, images, lottie
│   ├── components/               # Shared, atomic UI (Button, Avatar, Card)
│   ├── features/                 # Vertical slices: trips/, itinerary/, chat/, auth/
│   │   └── trips/
│   │       ├── screens/          # Screen-level components
│   │       ├── components/       # Feature-scoped components
│   │       ├── hooks/            # useTrips, useTrip
│   │       ├── api.ts            # tripsApi (HTTP)
│   │       └── store.ts          # zustand slice / RTK slice
│   ├── navigation/               # RootNavigator, AuthNavigator, AppTabs
│   ├── hooks/                    # Cross-cutting hooks (useAuth, useSocket)
│   ├── lib/                      # storage, socket, analytics, logger
│   ├── theme/                    # tokens, dark/light palette, typography
│   ├── i18n/                     # locale strings
│   ├── types/                    # Shared TS types
│   └── utils/                    # Pure helpers
├── __tests__/                    # Unit + RTL tests
├── e2e/                          # Detox or Maestro
└── babel.config.js / metro.config.js
```

### 4.2 Architectural Principles

1. **Feature-first folders, not type-first.** Group by domain (`trips/`) instead of by kind (`screens/`, `reducers/`). Easier to delete features.
2. **Navigation is a tree.** Use React Navigation's stack/tab/drawer composition. Authenticated vs unauthenticated stacks live behind a top-level guard.
3. **State has tiers**:
   - **Server state** → React Query / TanStack Query (caching, retries, background refetch).
   - **Client state** → Zustand (small, focused stores) or Redux Toolkit (larger apps with time-travel needs).
   - **Form state** → React Hook Form + Zod resolver.
   - **Persistent state** → MMKV (fast, sync) or AsyncStorage (slower, async).
4. **Native modules are isolated.** Wrap any native bridge behind a TS interface in `src/lib/<feature>.ts` so screens never call into native APIs directly.
5. **Performance budgets.**
   - Use `FlatList` / `FlashList` (Shopify) for any scrollable list.
   - Memoize list rows; avoid inline lambdas in hot paths.
   - Run animations on UI thread via **Reanimated 3** worklets.
   - Image caching with `expo-image` or `react-native-fast-image`.
6. **Networking parity with web.** Use the same Supabase Auth, database RPCs and private Realtime topics. Share TS types in a `packages/shared` workspace if you go monorepo.
7. **Offline-first considerations.** Use React Query persistence (`@tanstack/react-query-persist-client`) + MMKV. Queue mutations and replay on reconnect.
8. **Crash + analytics.** Sentry for crashes, PostHog/Amplitude for analytics, all wired in `App.tsx` so they catch from the first render.
9. **Accessibility from day one.** Provide `accessibilityLabel`, support large text, test with VoiceOver/TalkBack.
10. **CI for mobile.** GitHub Actions runs typecheck + foundation checks on
    `mobile/**` (`.github/workflows/mobile.yml`). Native binaries and OTA use
    **EAS Build** / Update via `mobile/eas.json` (credentials on Expo, not in CI).

### 4.3 Real-time on Mobile

- Subscribe to private Supabase trip and user channels as on the web.
- Keep the Realtime connection lifecycle tied to **app foreground state** (`AppState` API) — disconnect on background to save battery, reconnect on foreground.
- For push-style notifications when backgrounded, pair Realtime with **FCM/APNs** so the user is reachable even with the connection closed.

Mobile itinerary reminders use Expo local notifications. The signed-in app reads visible trips and timed activities through Supabase RLS. It reconciles up to 60 upcoming device requests on foreground, itinerary changes, user broadcasts and a five-minute foreground interval. Both the activity and alert must fall within the inclusive trip dates in the activity time zone. AsyncStorage keeps preferences per profile on each device. An activity overrides its trip, which overrides the 30-minute app default. Sign-out removes pending itinerary alerts. Scheduled requests can fire offline, but remote changes require another successful refresh.

### 4.4 Testing on Mobile

- **Unit / component**: Jest + `@testing-library/react-native`.
- **e2e**: Detox (mature, native runners) or **Maestro** (YAML-based, fast to author). Maestro is the modern choice for most teams.
- **Snapshot testing** sparingly — they break often and rarely catch real bugs.

---

## 5.6 Staging CI/CD

GitHub Actions checks the frontend and SQL on pull requests, then releases application changes from `main` to the shared `staging` environment in GitHub Deployments. The database migration precedes the Firebase rollout. A workflow failure alerts both maintainers. [Verify a web release](./CI_CD.md#verify-a-web-release) · [Release recovery](./CI_CD.md#failure-and-recovery).

## 6. Trip collaboration on Supabase

Activity and suggestion comment threads share the `trip_comments` table. Each comment references exactly one parent in the same trip. Trip membership governs reads and inserts, and the authenticated profile provides the author. Dropping the parent removes its thread. Database triggers send notifications to other trip members for changes and comments. Private trip broadcasts refresh open threads; private user broadcasts refresh the notification bell.

Itinerary items show the total number of comments with the thread collapsed by default. One membership-checked `trip_comment_counts` call returns totals and unread counts for all nonempty threads in a trip. Totals include the reader’s own comments and the full history. Unread badges use a private read position for each member and thread. Opening a thread advances that position to the latest loaded comment without clearing comments that arrived after it.

Trip sharing separates read-only previews from edit-access invitations without exposing raw IDs in the UI. Each trip carries an opaque `shareToken` alongside its `inviteCode`. Anonymous or signed-in visitors opening `/share/[shareToken]` load safe itinerary and map metadata via `get_shared_trip` and may submit a `trip_join_requests` entry (`request_to_join_trip`) after signing up or logging in; trip members review and approve or decline requests (`respond_trip_join_request`) from the `Invite` dialog. Direct collaborator links (`/join/[inviteCode]`) preview safe trip metadata (`preview_trip_invite`) and grant `EDITOR` membership after sign-in.

## 8. Agent Harness

WanderSync uses a repo-local agent harness to keep future coding sessions fast,
grounded, and mechanically checkable.

| Layer | Path | Responsibility |
|---|---|---|
| Entry map | `AGENTS.md` | Short contributor and agent contract. |
| Fast context | `.agents/read/` | Session-start project map, generated recent changes, and role briefs. |
| Deep harness docs | `docs/agent-harness/` | Principles, automation playbooks, and research rationale. |
| Freshness tooling | `scripts/update-agent-context.mjs`, `scripts/check-agent-harness.mjs` | Regenerate and verify the agent context pack. |
| Changelog | `change_log/` | Stores the reviewed rationale, architecture decisions, edge cases and verification evidence for merged changes. |
| Harness workflow | `.github/workflows/agent-harness.yml` | Checks context with read-only permissions on PRs and records merged PRs on `main`. |

The numbered journal is the source for the recent-change digest. Its 20 newest
entries determine the output, so a bot commit that publishes the digest cannot
invalidate it by changing the branch SHA. `npm run agent:context` reads the
working tree by default. `npm run agent:check` verifies the generated result.

When a PR merges into `main`, the writer preserves its authored entry or creates
a fallback from the reviewed description and changed paths. It updates the index
and digest against the current main branch, retrying a competing push without
rewriting history. The PR link identifies the record on a rerun.
