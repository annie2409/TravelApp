# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0039 — Mobile offline active-trip read](../../change_log/0039-mobile-offline-active-trip-read.md)

- **Summary** Adds durable AsyncStorage cache of the active trip (itinerary + linked places) for read-only offline use, with AppState foreground refresh. Mobile leads on PRD F9.1 before web.
- **Why** On-trip travelers need the plan without network. Web still lacks this; native should ship first with a clear offline ownership tree.
- **Architecture decisions** One active-trip snapshot (not a full trip DB) keeps scope small and matches “active trip” offline. AsyncStorage reused (already present) instead of adding MMKV. Mutations disabled while serving cache.
- **Edge cases** Expired/corrupt cache ignored. Unresolvable place ids skipped during sync. Opening a different trip online replaces the previous active snapshot.

### [0038 — feat(mobile): profile screen + sign-out](../../change_log/0038-feat-mobile-profile-screen-sign-out.md)

- **Summary** Adds a minimal &#96;/profile&#96; screen showing the signed-in user's name, email, and avatar (or initials) from the existing auth store session. Moves sign-out off the dashboard nav into profile, with a confirm dialog that calls &#96;clearAuth&#9…
- **Why** Undocumented in the PR.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0037 — Mobile Notifications Bell / Inbox](../../change_log/0037-mobile-notifications-inbox.md)

- **Summary** Adds mobile notifications bell + inbox parity with web `supabaseNotificationsApi` / `NotificationBell`, including unread badge, mark-read, and deep-links into trip tabs.
- **Why** P1 leftover after trips / places / maps / collab — travelers need the same activity inbox on device as on the web dashboard and trip header.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0036 — Mobile trip map tab](../../change_log/0036-mobile-trip-map-tab.md)

- **Summary** Wires the native maps shell into the trip workspace Map tab. Pins come from trip itinerary rows; missing coords are filled from the places library when `placeId` is set. `/map/demo` stays available for the stub sequence.
- **Why** Maps (#17) and trips (#16) landed separately; collab (#18) temporarily routed Map to `/map/[tripId]`. Users need the map inside the trip workspace tab with real itinerary pins.
- **Architecture decisions** Embedded &#96;TripMapScreen&#96; mode avoids nested &#96;Screen&#96;/SafeArea inside workspace chrome. Pin loading lives in &#96;useTripMapItems&#96; so the workspace tab and standalone route share one path. Explicit empty itinerary → empty map (n…
- **Edge cases** Itinerary rows without coords and without a resolvable place stay off the map. Individual place lookup failures are skipped so one bad id does not blank the map.

### [0035 — Document staging deployments and verified release links](../../change_log/0035-document-staging-deployments-and-verified-release-links.md)

- **Summary** Link the README, release runbook, architecture and contributor guides to the active web release. The repository About website now opens Firebase staging. The mobile release guide links back to the web runbook.
- **Why** GitHub previously displayed Vercel Preview and Production deployments alongside the shared staging environment, and its About website linked to the old provider. Developers need a reliable way to find the release serving requests.
- **Architecture decisions** GitHub Actions records staging deployments for the Firebase frontend and shared Supabase backend. The runbook links to deployment history, main workflow runs, the Firebase console and the live revision. Native Expo builds retain their separate dis…
- **Edge cases** A manual database verification can succeed without deploying the frontend, and documentation or mobile changes can advance main without a web rollout. Compare the served commit with the most recent successful Firebase deployment step.

### [0034 — Mobile Places Nav](../../change_log/0034-mobile-places-nav.md)

- **Summary** Adds Places entry points from the trips shell so `/places` is reachable after auth lands on the dashboard (home CTA alone was not enough).
- **Why** Places library (#15) and trips dashboard (#16) shipped separately; dashboard had no link into `/places`, so the library was hard to discover.
- **Architecture decisions** Reuse existing sand caption nav affordances; no new chrome or tab bar.
- **Edge cases** Places screen already returns to `/dashboard` via ← Trips.

### [0033 — Mobile Collab Chat / Voting / Comments](../../change_log/0033-mobile-collab-chat.md)

- **Summary** Adds mobile trip collaboration: chat + presence, voting/suggestions, comment threads with unread badges, and a dedicated realtime subscription layer mirroring web Supabase APIs.
- **Why** P1 web-parity after the trips shell — groups need the same live chat, suggestion voting, and activity comments on device.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0032 — chore: retire redundant Vercel frontend deployment config](../../change_log/0032-chore-retire-redundant-vercel-frontend-deployment-config.md)

- **Summary** Disconnect the Vercel project from &#96;annie2409/TravelApp&#96; and remove &#96;frontend/vercel.json&#96;. Vercel confirmed the project has no connected repository. The release runbook now links to the revision served by Firebase.
- **Why** Vercel was still processing commits and sometimes rejected previews because it could not verify the author. Firebase App Hosting and Supabase already serve the team's shared staging environment.
- **Architecture decisions** GitHub Actions tests incoming application changes, applies pending Supabase migrations after merge, deploys the frontend to Firebase and smoke-tests the release. The existing post-merge agent harness assigns this maintenance record its journal num…
- **Edge cases** Disconnecting the project before removing its Git deployment opt-out prevented the cleanup itself from triggering a Vercel build. Other projects share the same Vercel GitHub App installation. The legacy custom domain can continue serving its last…

### [0031 — Mobile Maps Shell](../../change_log/0031-mobile-maps-shell.md)

- **Summary** Adds a read-only native trip map shell: category pins, sequence polyline, and a tappable stop list. Stub trip id `demo` supplies sample Tokyo pins until WS-Trips wires real itinerary rows.
- **Why** Web already ships an interactive trip map; mobile beta needs the same pins + sequence surface on-device (parity gap P1).
- **Architecture decisions** Chose &#96;react-native-maps&#96; (Expo Go–compatible) over &#96;expo-maps&#96;. Screens import maps only via &#96;lib/maps/nativeMap&#96; (Architecture §4.2). Standalone &#96;/map/&#91;tripId&#93;&#96; — does not touch auth/places/chat/trips feat…
- **Edge cases** Web platform shows a non-map fallback. Explicit empty itinerary array → empty map; omitted items / &#96;demo&#96; → stub Tokyo sequence. Production Android Google Maps API key is a follow-up (plugin present; key not committed).

### [0030 — Mobile Places Library](../../change_log/0030-mobile-places-library.md)

- **Summary** Adds the Expo places library with list/search/add, per-place notes, and Google Maps URL import — parity with web `supabasePlacesApi` / `/places`.
- **Why** P1 mobile parity (TRA-4 / WS-Places): capture places once on-device before trips and itinerary wiring.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0029 — Mobile Trips Dashboard](../../change_log/0029-mobile-trips-dashboard.md)

- **Summary** Adds the mobile trips loop: dashboard (list / create / join), trip workspace shell at `/trip/[id]` with itinerary CRUD + reorder, and invite deep link `wandersync://join/:code` mirroring web `supabaseTripsApi` / itinerary APIs.
- **Why** P0 after auth — users need the same trip + itinerary surface as web before maps, chat, and places slices can attach.
- **Architecture decisions** API clients live under &#96;mobile/src/lib/api/&#96; and call the same Supabase tables/RPCs as web (&#96;create&#95;trip&#96;, &#96;join&#95;trip&#96;, &#96;reorder&#95;itinerary&#96;) Reorder uses Up/Down buttons (no new native drag dependency /…
- **Edge cases** Invalid invite → error state with link back to dashboard Unauthenticated join → stash code, redirect to login, resume on dashboard hydrate Delete trip restricted to owner (server RLS + UI)

### [0028 — Mobile EAS, CI, and store packaging](../../change_log/0028-mobile-eas-ci-store-packaging.md)

- **Summary** Adds EAS build profiles, iOS/Android application IDs, branded icon/splash assets, store listing scaffolding, and a Mobile CI workflow for the Expo app.
- **Why** Store-ready beta needs bundle IDs, reproducible EAS profiles, and CI gates before TestFlight/Play internal tracks — independent of feature screens.
- **Architecture decisions** Mobile CI does &#42;&#42;not&#42;&#42; call &#96;eas build&#96; (credentials live on Expo). No Vercel path; web staging remains Firebase App Hosting. &#96;extra.eas.projectId&#96; omitted until operators run &#96;eas init&#96; (see &#96;mobile/sto…
- **Edge cases** Auth scheme/plugins from &#35;12 left intact; this PR only adds IDs + splash plugin options. &#96;expo-doctor&#96; is advisory in CI (needs Expo API / project link).

### [0027 — Mobile Auth Shell](../../change_log/0027-mobile-auth-shell.md)

- **Summary** Adds the first Supabase auth shell to the Expo app: SecureStore-backed sessions, passwordless email magic link, Google via the **existing Supabase Google provider** (same project as web), and an auth gate that routes between `/login` and home.
- **Why** On-device collaboration needs the same verified Supabase identity as the web app before trips, realtime, or offline slices can land.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0026 — feat(mobile): align Expo theme/UI with web brand](../../change_log/0026-feat-mobile-align-expo-theme-ui-with-web-brand.md)

- **Summary** Aligns the Expo mobile shell with WanderSync’s existing web visual system (sage/sand/ink tokens, Clash Display + Satoshi, shared brand/UI primitives).
- **Why** Undocumented in the PR.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0025 — Mobile Scaffold](../../change_log/0025-mobile-scaffold.md)

- **Summary** Added the first WanderSync mobile package as an Expo-managed React Native app. The scaffold establishes routing, theme tokens, root scripts, and a lightweight foundation verification command.
- **Why** WanderSync needs a native mobile surface for on-trip usage, collaboration, maps, and offline-first beta work. This PR creates the safe base for later auth, trip, realtime, and map slices.
- **Architecture decisions** See changed files Architecture.md.
- **Edge cases** Undocumented in the PR.

### [0024 — Recognize the verified SQL Editor migration baseline](../../change_log/0024-verify-staging-function-baseline.md)

- **Summary** The shared staging database was populated in the Supabase SQL Editor. Its stored routine text differed from the scripts used to build the CI reference database, so the first automated release stopped during read-only verification.
- **Why** The team needs CLI migration history to preserve existing trips and continue deploying from `main`. Replaying old migrations would put that data at risk.
- **Architecture decisions** Compare the complete function catalog with a pair of reviewed SHA-256 fingerprints for historical prefix `20261117090000`. The live database and migration reference have the same 15 routine owners, definition wrappers and executable tokens. Differ…
- **Edge cases** Any other change to a routine or another catalog group blocks reconciliation. The recording transaction rechecks the exact observed schema before inserting historical versions. A retry verifies the existing history.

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
