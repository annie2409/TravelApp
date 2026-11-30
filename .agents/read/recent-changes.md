# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

<<<<<<< HEAD
=======
### [0048 — CI core journey and fuzz tests](../../change_log/0048-ci-journey-and-fuzz-tests.md)

- **Summary** Adds durable journey inventory and trip-realtime fuzz coverage to PR/main CI so presence subscribe races and missing core surfaces fail before merge.
- **Why** Rapid trip enter/leave crashed on the old presence-after-subscribe pattern. CI already ran Jest and a sign-in Playwright check, but not presence fuzz or broader journey smoke. Mobile CI only verified foundation files.
- **Architecture decisions** Keep heavy Expo GUI / Maestro out of PR CI. Web: Jest lifecycle + randomized multi-trip fuzz, Playwright core-route smoke and nav thrashing (offline to hosted providers). Mobile: Node scripts for journey inventory and a lease/ zombie mock that rej…
- **Edge cases** Unauthenticated web journeys only assert redirects/shell stability. Full authenticated e2e remains local/manual. Fuzz uses deterministic PRNG seeds.

>>>>>>> 76f7dd3 (test: add core journey smoke and realtime fuzz to CI)
### [0047 — Fix trip presence callbacks after subscribe()](../../change_log/0047-fix-presence-after-subscribe.md)

- **Summary** Stops the Render Error `cannot add 'presence' callbacks for realtime:trip:… after 'subscribe()'` when entering and leaving trips quickly on mobile (and the same race on web).
- **Why** Supabase `client.channel(topic)` reuses an in-flight topic while async `removeChannel` has not finished. Remounts (Strict Mode, offline toggle, rapid navigation) re-bound `.on('presence')` on an already joined channel and threw.
- **Architecture decisions** Refcount trip channel leases with a short dispose delay so remounts reclaim the live subscription. Before binding handlers, await removal of any zombie topic. Presence/broadcast handlers still register only before `subscribe()`.
- **Edge cases** Concurrent subscribers share one channel. Dispose delay covers Strict Mode; the zombie wait covers leave→re-enter after teardown started. Typing still uses the active channel map.

### [0046 — Calendar ICS export and interactivity fixes](../../change_log/0046-calendar-ics-export-and-fixes.md)

- **Summary** Ships F10.1 ICS export for trip itineraries on web and mobile, and fixes calendar interactivity gaps on the existing FullCalendar view plus a mobile day schedule.
- **Why** PRODUCT_SPEC marks ICS export as MVP MUST, and empty itineraries could not use calendar slot-add. Mobile had list-only itinerary with no calendar parity.
- **Architecture decisions** Web keeps FullCalendar; mobile adds a lightweight day-strip schedule (no new native calendar dependency). ICS is generated client-side; Google Calendar sync is via `.ics` import, not Calendar API OAuth.
- **Edge cases** Drag/resize failures revert via FullCalendar `info.revert()`. Trip start dates parse as local midnight. Mobile share sheet currently sends ICS text (not a file attachment). Dev-only `/dev/calendar-preview` for unsigned local checks.

### [0045 — feat: one-click day route planner](../../change_log/0045-feat-one-click-day-route-planner.md)

- **Summary** Adds **Plan day route** (PRODUCT_SPEC F3.5 MVP): reorders a day’s stops using travel times and opening hours, with trip default + per-day transport mode override and fallbacks. Pure TypeScript solver (no OR-Tools yet).
- **Why** Segment travel chips existed, but there was no one-click optimal day order. Hours were display-only for planning.
- **Architecture decisions** Client-side exhaustive ≤7 / NN+2-opt; hard hours in schedule simulation; mode cascade preferred → walking → shortest.
- **Edge cases** Stops without coords left in place; infeasible hours surface warnings; Maps unavailable → estimates.

### [0044 — Google Maps Takeout / list import (F1.1–F1.4)](../../change_log/0044-google-maps-takeout-import.md)

- **Summary** Adds batch Google Maps data import into the Place Library on web and mobile: Takeout `Saved Places.json`, KML/CSV uploads, and public My Maps `mid=` URLs (server fetches KML). Extends F1.3 single-URL paste already shipped in Slice 1.
- **Why** PRODUCT_SPEC F1.1–F1.2 are MVP MUST items for closing the capture-to-plan gap. Users already save places in Google Maps; Takeout/KML is the ToS-friendly path (no Saved Places scraping).
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** See changed files frontend/src/&#95;&#95;tests&#95;&#95;/mapsImport.test.ts.

### [0043 — YouTube → itinerary MVP](../../change_log/0043-youtube-to-itinerary.md)

- **Summary** Users can paste a YouTube watch / youtu.be / Shorts URL, review extracted locations, save them into multiple place lists (default **Want to go**), and seed an existing or new trip itinerary.
- **Why** Inspiration import from travel videos was missing. The Place Library was a single flat list (tags only). PRODUCT_SPEC-adjacent to Maps list import.
- **Architecture decisions** See changed files Architecture.md.
- **Edge cases** See changed files frontend/src/&#95;&#95;tests&#95;&#95;/youtube.test.ts · supabase/tests/place&#95;lists.sql.

### [0042 — docs: Google OAuth consent branding](../../change_log/0042-docs-google-oauth-consent-branding.md)

- **Summary** Adds root `GOOGLE_OAUTH_CONSENT_BRANDING.md` explaining why Google consent shows `*.supabase.co`, how operators set App name in Google Cloud, and that WanderSync must not be hardcoded as final. Links from README, TestFlight runbook, and AGENTS.md…
- **Why** Consent branding is Google Cloud Console work, not Expo/app code. Agents need a durable deferral so they do not treat WanderSync as the permanent OAuth App name.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0041 — docs: TestFlight and store operator steps](../../change_log/0041-docs-testflight-and-store-operator-steps.md)

- **Summary** Adds root `TEST_FLIGHT_AND_STORE_STEPS.md` — thorough operator runbook for Apple TestFlight / App Store and Google Play via EAS. No secrets.
- **Why** EAS project link, public env, preview verify, and Supabase `wandersync://login/callback` allowlist are done; operators still need a single checked path for ASC API key → `eas credentials`, TestFlight, and Play.
- **Architecture decisions** None — documentation only. Points at existing &#96;mobile/eas.json&#96; / &#96;mobile/store/README.md&#96;.
- **Edge cases** Re-verify steps included if Supabase project or Apple credentials are reset. Secrets stay out of git.

### [0040 — chore(mobile): link EAS projectId and ignore .env](../../change_log/0040-chore-mobile-link-eas-projectid-and-ignore-env.md)

- **Summary** Links the Expo/EAS project for WanderSync mobile and tightens local env gitignore. No secrets in this PR — EAS &#96;EXPO&#95;PUBLIC&#95;&#42;&#96; Supabase values were set on the Expo project via CLI only.
- **Why** Store/EAS builds need a linked &#96;projectId&#96;, and local Expo Go &#96;.env&#96; must stay out of git.
- **Architecture decisions** Created/linked &#96;&#64;bennyhwanggggg/wandersync-mobile&#96; (&#96;projectId&#96; &#96;5a2a0690-f96b-4424-8db1-085a3a872263&#96;). Public Supabase URL + publishable key live as EAS project env vars (development / preview / production), not in th…
- **Edge cases** Root &#96;.gitignore&#96; already ignored &#96;&#42;&#42;/.env&#96;; &#96;mobile/.gitignore&#96; now also ignores &#96;.env&#96; / &#96;.env.&#42;&#96; while keeping examples.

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
<<<<<<< HEAD

### [0028 — Mobile EAS, CI, and store packaging](../../change_log/0028-mobile-eas-ci-store-packaging.md)

- **Summary** Adds EAS build profiles, iOS/Android application IDs, branded icon/splash assets, store listing scaffolding, and a Mobile CI workflow for the Expo app.
- **Why** Store-ready beta needs bundle IDs, reproducible EAS profiles, and CI gates before TestFlight/Play internal tracks — independent of feature screens.
- **Architecture decisions** Mobile CI does &#42;&#42;not&#42;&#42; call &#96;eas build&#96; (credentials live on Expo). No Vercel path; web staging remains Firebase App Hosting. &#96;extra.eas.projectId&#96; omitted until operators run &#96;eas init&#96; (see &#96;mobile/sto…
- **Edge cases** Auth scheme/plugins from &#35;12 left intact; this PR only adds IDs + splash plugin options. &#96;expo-doctor&#96; is advisory in CI (needs Expo API / project link).
=======
>>>>>>> 76f7dd3 (test: add core journey smoke and realtime fuzz to CI)
