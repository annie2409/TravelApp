# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0066 — Android standalone release for untethered testing](../../change_log/0066-android-standalone-untethered.md)

- **Summary** Add `npm run mobile:android:release` to build/install a release APK with the JS bundle embedded so Pixel testing works without Metro or USB reverse. Document the debug red-screen cause and USB reverse / LAN bundler workarounds; keep a small `mobil…
- **Why** Debug native installs die with “Unable to load script” when the cable or `adb reverse` drops. Benny needs an install-once, unplug-and-use path.
- **Architecture decisions** &#96;assembleRelease&#96; with the existing local &#42;&#42;debug&#42;&#42; keystore (no new keys). Script passes &#96;-Pandroid.enableMinifyInReleaseBuilds=false&#96; — Expo’s default minify=true R8-stripped WorkManager and crashed on cold start.…
- **Edge cases** &#96;install -r&#96; works when signing matches; script uninstalls/retries on mismatch. &#96;android/&#96; remains gitignored (CNG); minify override lives in the script.

### [0065 — Mobile PKCE S256 via WebCrypto polyfill](../../change_log/0065-mobile-pkce-s256-webcrypto.md)

- **Summary** Supabase auth-js fell back to PKCE `plain` on React Native because Hermes lacks `crypto.subtle`, logging “WebCrypto API is not supported”. Install an `expo-crypto` WebCrypto polyfill before auth so Google OAuth uses `code_challenge_method=s256` in…
- **Why** S256 is the secure PKCE method. The plain fallback is weaker and noisy in the debugger; Expo Go and `expo run:*` both ship `expo-crypto`.
- **Architecture decisions** Use &#96;expo-crypto&#96; (already available in Expo Go) rather than a custom native module or silencing the warning. Core helpers are injectable for Node unit tests; Expo wiring lives in &#96;webCryptoPolyfill.ts&#96;.
- **Edge cases** If the runtime already has &#96;subtle.digest&#96; + &#96;getRandomValues&#96;, the polyfill is a no-op. Only SHA-256 is polyfilled (what auth-js needs for PKCE).

### [0064 — Patch expo-modules-jsi for Xcode 26.2+](../../change_log/0064-ios-expo-modules-jsi-xcode26.md)

- **Summary** `expo run:ios` failed on Xcode 26.2/26.3 while building the ExpoModulesJSI xcframework: Swift rejected `withEncodedValue` with “sending 'slot' risks causing data races”. Apply the upstream fix from expo/expo#54073 via `patch-package` so the pointe…
- **Why** SDK 58’s published `expo-modules-jsi@58.0.24` still uses `nonisolated(unsafe) let slot`, which Xcode 26.2+ flags when captured by `JavaScriptActor.assumeIsolated`.
- **Architecture decisions** Prefer a narrow &#96;patch-package&#96; for the published SDK 58 package over disabling Swift concurrency checks. Prefer &#96;applicationId&#96; over &#96;expoGoConfig&#96; when both are present so native packaging wins.
- **Edge cases** Expo Go (&#96;host.exp.exponent&#96; / &#96;host.exp.Exponent&#96;) still gets &#96;exp://&#96;. Physical iPhone native builds remain blocked without Apple signing/credentials. Terraform / Supabase Auth URL config is out of scope for this PR.

### [0063 — Auth redirect for four runtimes + callback route](../../change_log/0063-auth-redirect-four-runtimes.md)

- **Summary** Google OAuth redirect selection covers Expo Go (`exp://`) and native (`wandersync://`) without mistaking bare native builds for Expo Go. A real `/login/callback` route exchanges the auth code so deep links no longer show Unmatched Route. Unit test…
- **Why** Benny’s Pixel returned `wandersync://login/callback?code=…` (native scheme) then Expo Router had no matching screen. Expo Go bare misreports still need `exp://`; native must keep `wandersync://`.
- **Architecture decisions** Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.
- **Edge cases** Undocumented in the PR.

### [0062 — Force exp:// when Expo Go reports bare](../../change_log/0062-expo-go-bare-exp-oauth-redirect.md)

- **Summary** On Pixel Expo Go, Constants reported `executionEnvironment=bare` and `appOwnership=null`, so `Linking.createURL` emitted `wandersync://login/callback`. Auth now detects Expo Go via `expoGoConfig` / `expoVersion` / `linkingUri` and builds `exp://<m…
- **Why** PR #45–#47 still left Custom Tabs stuck; Metro logged wandersync redirect while Benny saw “Google sign in cancelled” after account pick.
- **Architecture decisions** Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.
- **Edge cases** Undocumented in the PR.

### [0061 — Always Linking.createURL for OAuth redirect](../../change_log/0061-oauth-always-linking-createurl.md)

- **Summary** Google OAuth still used `wandersync://login/callback` after PR #46 because Expo Go runtime detection (`appOwnership` / `storeClient`) returned false on device. `getAuthRedirectUrl()` now always calls `Linking.createURL`, which yields `exp://` in E…
- **Why** Metro logged `redirectTo= wandersync://login/callback` while serving #46; Custom Tabs stayed stuck.
- **Architecture decisions** Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.
- **Edge cases** Undocumented in the PR.

### [0060 — Force Expo Go exp:// OAuth redirect](../../change_log/0060-expo-go-force-exp-oauth-redirect.md)

- **Summary** Google OAuth in Expo Go still sent `redirect_to=wandersync://login/callback`, so Chrome Custom Tabs never returned after account selection. Auth redirects now detect Expo Go (`appOwnership` / `storeClient`) and always use `Linking.createURL('login…
- **Why** PR #45 used `makeRedirectUri({ native: wandersync://… })`. On device the authorize Intent still carried `wandersync://`, which no app handles.
- **Architecture decisions** Detect Expo Go via &#96;Constants.appOwnership === 'expo'&#96; or &#96;executionEnvironment === storeClient&#96;. Avoid &#96;makeRedirectUri({ native })&#96; for this callback. Dev &#96;console.log&#96; of &#96;redirectTo&#96; / authorize &#96;red…
- **Edge cases** Supabase Redirect URLs must include &#96;exp://&#42;&#42;/--/login/callback&#96; (or the exact Metro URL). Store/dev builds still use &#96;wandersync://login/callback&#96;. Metro may warn WebCrypto missing (PKCE plain); separate follow-up.

### [0059 — Expo Go OAuth redirect](../../change_log/0059-expo-go-oauth-redirect.md)

- **Summary** Google sign-in in Expo Go no longer redirects to `wandersync://login/callback` (which Expo Go cannot open). Mobile now uses `makeRedirectUri` so Custom Tabs return via `exp://…/--/login/callback`, while store/dev builds keep `wandersync://login/ca…
- **Why** On a physical Pixel with Expo Go, Chrome Custom Tabs stuck after Google Continue because no app handled `wandersync://`.
- **Architecture decisions** Keep a single Supabase Google provider; no native Google SDK. Compute the redirect at runtime with &#96;expo-auth-session&#96; &#96;makeRedirectUri&#96; (&#96;native: wandersync://login/callback&#96;). Pass the &#42;&#42;same&#42;&#42; &#96;redire…
- **Edge cases** Expo Go host varies (&#96;127.0.0.1&#96; via &#96;adb reverse&#96;, or LAN IP) — allowlist &#96;exp://&#42;&#42;/--/login/callback&#96; (or the exact Metro URL). Magic links in Expo Go also need the current &#96;exp://&#96; URL allowlisted; store…

### [0058 — docs(local-dev): physical Android/iOS device loop for Expo](../../change_log/0058-docs-local-dev-physical-android-ios-device-loop-for-expo.md)

- **Summary** Adds a short &#42;&#42;Physical devices&#42;&#42; subsection to &#96;docs/LOCAL&#95;DEV.md&#96; so local Expo work can target a USB Android phone and a physical iPhone.
- **Why** &#96;LOCAL&#95;DEV.md&#96; already pointed at Expo Go / Metro but did not list exact device commands, USB debugging / Wi‑Fi prerequisites, or iOS signing blockers for optional &#96;expo run:&#42;&#96;.
- **Architecture decisions** Day-to-day mobile expects &#42;&#42;Expo Go&#42;&#42; (root &#96;mobile:dev&#96; / &#96;mobile:android&#96; / &#96;mobile:ios&#96; wrap &#96;expo start&#96;). Custom development builds remain optional (&#96;eas.json&#96; / &#96;npx expo run:ios&#1…
- **Edge cases** Android USB needs platform-tools (&#96;adb&#96;) + USB debugging / trust computer. &#96;npm run mobile:ios&#96; targets the &#42;&#42;simulator&#42;&#42;, not a physical iPhone (Expo Go over Wi‑Fi for phones). Durable native &#96;run:ios --device&…

### [0057 — Docs: complete tech stack](../../change_log/0057-docs-tech-stack.md)

- **Summary** Adds `docs/TECH_STACK.md`: high-level system overview with Mermaid diagrams, then subsections for clients, backend boundary, Supabase data, AI/media, Terraform/CI/CD, and testing. Links from Architecture, README, LOCAL_DEV, and INFRA. Documents on…
- **Why** New engineers need one accurate stack map; Architecture.md alone mixes behavior with inventory and lacked diagrams.
- **Architecture decisions** Dedicated TECH_STACK.md instead of bloating Architecture.md; Architecture keeps behavioral design and points to the inventory.
- **Edge cases** Terraform CI is plan-on-PR / apply-on-main (not fmt-only). Playwright includes mobile-layout viewport tests for the web app.

### [0056 — Web mobile browser layout](../../change_log/0056-web-mobile-browser-layout.md)

- **Summary** Make the Next.js web app usable in a phone browser (~390px). Trip itinerary filters and day-route controls no longer clip off-screen; primary tap targets and modals work better on narrow viewports. Playwright asserts no horizontal overflow on key…
- **Why** Auditing the web app at iPhone width showed filter chips and “Plan day route” controls extending past the viewport (clipped by `overflow-x: hidden`), plus undersized back/invite controls and modals that were awkward on short screens.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** See changed files frontend/e2e/helpers/mobileAuth.ts · frontend/e2e/mobile-layout.browser.ts.

### [0055 — Terraform CI/CD + GCS remote state](../../change_log/0055-terraform-ci-cd-gcs-state.md)

- **Summary** Adds GitHub Actions Terraform workflow for `infra/**`: PR runs `fmt -check`, `init`, `validate`, `plan`; merge to `main` runs `apply -auto-approve`. Enables GCS remote state and documents WIF auth.
- **Why** Local-only state is unsafe for CI apply. Staging deploy already uses OIDC/WIF; Terraform needed the same pattern with a dedicated provider/SA because the staging WIF provider is locked to `deploy.yml` on `main`.
- **Architecture decisions** Separate WIF provider `terraform` (PR + main push) vs deploy `staging`. No GitHub secrets for GCP TF auth. Auto-apply only after PR plan review.
- **Edge cases** Do not destroy state bucket from this stack. Import-first; empty remote state would recreate live secrets—always migrate/push known-good state.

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
