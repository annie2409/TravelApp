# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0054 — Terraform infra scaffold (GCP + optional Supabase)](../../change_log/0054-terraform-infra-scaffold.md)

- **Summary** Adds `infra/` Terraform to adopt GCP project `travel-app-505913` APIs, Secret Manager secret *shells*, and App Hosting secret IAM. Optional Supabase Auth URL settings; SQL migrations remain schema SoT. Docs cover local state and optional GCS backe…
- **Why** Staging secrets and IAM already exist in console; operators need import-first IaC without recreating or destroying live App Hosting.
- **Architecture decisions** Local TF state by default. Secret *resources* only — versions out of band. Supabase provider off unless `enable_supabase` + token. App Hosting backend still Firebase/CI, not TF.
- **Edge cases** Re-apply without import would try to recreate existing secrets/IAM — always import first. Empty Supabase token uses a non-API placeholder so GCP-only plan works. `prevent_destroy` blocks accidental secret deletes.

### [0053 — gcloud Secret Manager env:pull for local dev](../../change_log/0053-gcloud-secret-manager-env-pull.md)

- **Summary** Adds `npm run env:pull` from GCP Secret Manager (`travel-app-505913`), extends `setup` for frontend + mobile installs, and ships `docs/LOCAL_DEV.md` for full local functionality (web, mobile, Auth, Maps, YouTube, Gemini, day-route, calendar, Supab…
- **Why** New developers with GCP access should clone, pull secrets, and run every product surface without pasting keys by hand.
- **Architecture decisions** Pull via &#96;gcloud secrets versions access&#96;. Writes &#96;frontend/.env.local&#96; and &#96;mobile/.env&#96; (gitignored). Never prints secret values. Mobile Supabase vars map from the same SM secrets as web. &#96;EXPO&#95;PUBLIC&#95;WEB&#95;…
- **Edge cases** Missing required SM secrets → exit with &#42;&#42;names&#42;&#42; only. &#96;NEXT&#95;PUBLIC&#95;GOOGLE&#95;MAPS&#95;API&#95;KEY&#96; may be absent from SM (maps degrade). Localhost OAuth needs &#96;http://localhost:3000/login/verify&#96; allowlis…

### [0052 — Wire GEMINI_API_KEY into App Hosting runtime](../../change_log/0052-wire-gemini-api-key-into-app-hosting-runtime.md)

- **Summary** Binds Secret Manager secret `GEMINI_API_KEY` into Firebase App Hosting RUNTIME via `frontend/apphosting.yaml`, so YouTube extract and day-stop notes can call Gemini Developer API free-tier `gemini-3.5-flash-lite` on staging after the next rollout.
- **Why** PR #36 shipped Gemini free-tier extract/notes with heuristic fallback. The API key is created and stored; App Hosting needs this YAML binding (IAM granted to `wandersync-staging`).
- **Architecture decisions** RUNTIME-only (server routes; never `NEXT_PUBLIC_*`). Key is a Gemini Developer API / AI Studio free-tier key (no Blaze prepaid Gemini path). Stored in Secret Manager on `travel-app-505913` for App Hosting; local uses gitignored `frontend/.env.local`.
- **Edge cases** Without the secret on a given rollout, extract/notes fall back to heuristics / skip. Free-tier RPM/RPD → 429 → soft-fail.

### [0051 — Gemini extract and plan notes](../../change_log/0051-gemini-extract-and-plan-notes.md)

- **Summary** YouTube place extraction now prefers Firebase AI Logic / Gemini Developer API (`gemini-3.5-flash-lite`) for structured places + must-see notes, with heuristic fallback. Review UI edits notes; saves use `place_notes.body` and `itinerary_items.notes…
- **Why** Travel videos often say *why* a place matters; bare place names lose that context. Free-tier Spark Gemini avoids Blaze prepaid while improving notes.
- **Architecture decisions** Server-only &#96;GEMINI&#95;API&#95;KEY&#96; via Gemini Developer API REST from Next route handlers (same App Hosting runtime as YouTube extract). No client Firebase AI Logic SDK / no App Check required for this path. Algorithmic &#96;planDayRoute…
- **Edge cases** Missing &#96;GEMINI&#95;API&#95;KEY&#96;, 429 rate limits, empty/malformed model JSON → heuristic extract or empty day notes. oEmbed-only videos (no description) still rely on title heuristics.

### [0050 — Wire YOUTUBE&#95;DATA&#95;API&#95;KEY into App Hosting runtime](../../change_log/0050-wire-youtube-data-api-key-into-app-hosting-runtime.md)

- **Summary** Binds Secret Manager secret &#96;YOUTUBE&#95;DATA&#95;API&#95;KEY&#96; into Firebase App Hosting RUNTIME via &#96;frontend/apphosting.yaml&#96;, so &#96;/api/youtube/extract&#96; can use YouTube Data API v3 on staging after the next rollout.
- **Why** PR &#35;28 shipped YouTube → itinerary extract with oEmbed fallback. The GCP key is created and stored; App Hosting needs this YAML binding (IAM already granted to &#96;wandersync-staging&#96;).
- **Architecture decisions** RUNTIME-only availability (server extract route; never &#96;NEXT&#95;PUBLIC&#95;&#42;&#96;). No IP application restriction on the key: App Hosting egress IPs are not fixed; API restriction is YouTube Data API v3 only.
- **Edge cases** Without the secret on a given rollout, extract still falls back to oEmbed. Local uses gitignored &#96;frontend/.env.local&#96; (not in this PR).

### [0049 — Fix nested button in dashboard trip cards](../../change_log/0049-fix-dashboard-nested-trip-card-button.md)

- **Summary** Stops React hydration warnings (`<button>` cannot contain a nested `<button>`) on the web dashboard by making trip cards a `role="button"` container instead of a native `<button>`, so the owner delete control can remain a real button.
- **Why** Owner trip cards wrapped the delete control inside a clickable `<button>` card. Browsers and React flag nested interactive content; journey/fuzz runs surfaced the hydration console error on every dashboard visit.
- **Architecture decisions** Keep delete as `<button type="button">` for accessibility; promote the card to a focusable `div` with Enter/Space activation.
- **Edge cases** Keyboard users can still open a trip with Enter/Space. Delete still stops propagation so it does not navigate into the trip.

### [0048 — CI core journey and fuzz tests](../../change_log/0048-ci-journey-and-fuzz-tests.md)

- **Summary** Adds durable journey inventory and trip-realtime fuzz coverage to PR/main CI so presence subscribe races and missing core surfaces fail before merge.
- **Why** Rapid trip enter/leave crashed on the old presence-after-subscribe pattern. CI already ran Jest and a sign-in Playwright check, but not presence fuzz or broader journey smoke. Mobile CI only verified foundation files.
- **Architecture decisions** Keep heavy Expo GUI / Maestro out of PR CI. Web: Jest lifecycle + randomized multi-trip fuzz, Playwright core-route smoke and nav thrashing (offline to hosted providers). Mobile: Node scripts for journey inventory and a lease/ zombie mock that rej…
- **Edge cases** Unauthenticated web journeys only assert redirects/shell stability. Full authenticated e2e remains local/manual. Fuzz uses deterministic PRNG seeds.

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
