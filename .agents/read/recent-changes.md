# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0088 — Native mobile date/time pickers, location-aware timezones, and Google Calendar export](../../change_log/0088-native-datetime-pickers-and-activity-timezones.md)

- **Summary** Replaced plain-text mobile date/time fields with native `@react-native-community/datetimepicker` controls across Add/Edit Activity, Create/Edit Trip, and Place opening-hour overrides. Added offline location-aware IANA timezone resolution (`@photos…
- **Why** Typing `YYYY-MM-DD` and `HH:mm` strings on mobile was error-prone, and activities lacked explicit timezone modeling—causing cross-timezone trips (e.g., planning Tokyo stops from Sydney) to lose local wall-clock intent when viewing or exporting eve…

### [0087 — Mobile keyboard visibility across modals and typing surfaces](../../change_log/0087-mobile-keyboard-visibility.md)

- **Summary** Eliminates software-keyboard overlap across Add/Edit Activity (`Notes` and all form fields) and every other typing surface in `mobile/`, while preserving the flush Chat composer from PRs #59 and #61.
- **Why** On Android `<Modal>` / edge-to-edge windows, `KeyboardAvoidingView` (`behavior={undefined}`) did not lift modal sheets above Gboard, and on both iOS and Android `ScrollView` failed to scroll lower fields (`Notes`, CTAs) or keep scrolling as multil…

### [0086 — Joyful cartoon travel app icon across mobile and web](../../change_log/0086-cartoon-travel-app-icon.md)

- **Summary** Replaced the generic geometric line-art globe icon with a warm, slightly cartoonish travel app icon across Mobile (`mobile/`) and Web (`frontend/`). The new artwork depicts a chubby smiling airplane soaring along a bouncy dotted flight trail from…
- **Why** The previous sparse monochrome wireframe globe read as a generic network utility rather than a joyful travel planner, and `frontend/src/app/` had no static `favicon.ico`, `icon.png`, or `apple-icon.png` assets at all.

### [0085 — Remove "Optional with location" copy from activity and suggestion forms](../../change_log/0085-remove-optional-with-location-copy.md)

- **Summary** Removed the `"Optional with location"` label hint and instructional placeholder copy across Add Activity, Edit Activity, and Suggest a Place forms on Web (`frontend/`) and Mobile (`mobile/`). Leaving Activity Name blank when a Location is provided…
- **Why** The secondary `"Optional with location"` badge and `"Defaults to location name if left blank"` placeholder cluttered the Activity Name and Name fields across web modals and narrow mobile sheets when the fallback already works seamlessly in the bac…

### [0084 — Trip read-only share, join requests, and collaborator invite flow](../../change_log/0084-trip-share-and-invite-flow.md)

- **Summary** Replaced exposed raw invite codes (`Invite · <code/ID>`) across web and mobile with two separate 3-tier semantic actions: **Share** (read-only `/share/[shareToken]` preview with **Request to Join**) and **Invite** (direct edit-access `/join/[invit…
- **Why** Displaying raw invite codes cluttered trip headers and conflated read-only itinerary previews with full collaborator edit access, while logged-out visitors lost their trip destination after completing authentication.

### [0083 — Custom 5-layer WanderSync Map SDK theme and decluttered chrome](../../change_log/0083-custom-map-sdk-theme.md)

- **Summary** Introduces a unified 5-layer WanderSync Map SDK Design System across Web (`frontend/src/lib/mapTheme.ts`) and Mobile (`mobile/src/theme/mapTheme.ts`) with instant Light (`Warm Linen & Coastal Sage`) and Dark (`Botanical Night Pine`) cartography, P…
- **Why** Default Google/OS map palettes, noisy commercial POI icons, and stock bottom-right widgets (`Keyboard shortcuts`, Street View, camera/toolbar popups) clashed with WanderSync's 3-tier botanical-sage & warm-linen design system and competed visually…

### [0082 — Default blank activity name to location name](../../change_log/0082-activity-name-location-fallback.md)

- **Summary** Adding or editing an activity (and suggesting a place) across Web (`frontend/`) and Mobile (`mobile/`) no longer blocks submission when Activity Name is left blank or cleared while a Location is provided. Instead, the activity title automatically…
- **Why** Previously, `Title *` carried HTML `required` validation on web and hard `Title is required` checks on both web and mobile whenever coordinates were already resolved or background geocoding returned no match, forcing redundant manual typing when a…

### [0081 — Export to Google Maps and Google My Maps (.kml)](../../change_log/0081-export-to-google-maps.md)

- **Summary** Replaced the itinerary `Export .ics` button with **Export to Google Maps** across Web (`frontend/`) and Mobile (`mobile/`). Travelers can open turn-by-turn multi-stop Google Maps routes (including per-day routes and >10-stop connected legs) or exp…
- **Why** Travelers wanted direct one-tap handoff of planned trip stops into Google Maps and Google My Maps rather than downloading `.ics` calendar files from the itinerary toolbar.

### [0080 — Codify automatic squash-and-merge PR workflow rule](../../change_log/0080-agent-guide-squash-merge-rule.md)

- **Summary** Codified the repository-wide PR merge workflow in `AGENTS.md`, `.agents/read/`, and `docs/agent-harness/`: agents must sync/rebase onto `origin/main`, pass all required local and deployment checks, and automatically squash-and-merge (`--squash --d…
- **Why** Leaving verified PRs open awaiting routine merge confirmation slowed parallel iteration and created unnecessary rebase churn across concurrent branches.

### [0079 — Full 3-tier design system adoption and Light/Dark Appearance settings](../../change_log/0079-full-design-system-and-dark-mode.md)

- **Summary** Completed 100% 3-tier semantic design-system adoption across every web (`frontend/`) and mobile (`mobile/`) screen and added full Light & Dark Mode support with `System` / `Light` / `Dark` Appearance settings. Both platforms default to `System`, r…
- **Why** Remaining hardcoded light surfaces (`bg-white`, `bg-slate-50`, `text-[#2c3a37]`, `bg-red-50`) and static module-load React Native `StyleSheet.create` objects prevented cohesive dark-mode rendering and runtime theme switching.

### [0078 — Location suggestions and Google Maps link auto-fill](../../change_log/0078-location-suggestions-and-maps-import.md)

- **Summary** Restores reliable worldwide location autocomplete across New Trip, New/Edit Activity, Suggest a Place, and Saved Places on both web and mobile. Adds direct Google Maps link auto-fill (including `maps.app.goo.gl` and `goo.gl/maps` short links) and…
- **Why** Web `PlaceSearch` broke when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` was restricted to Android (`com.wandersync.mobile`) and unbound on App Hosting, while New Trip and mobile forms lacked autocomplete entirely and exposed raw coordinate fields.

### [0077 — Cross-platform 3-tier design system and WCAG AA contrast revamp](../../change_log/0077-design-system-contrast-revamp.md)

- **Summary** Introduces a unified 3-tier design system (primitives, WCAG 2.1 AA semantic tokens, and shared component variants) across `frontend/` and `mobile/`, preserving WanderSync's botanical-sage and warm-linen aesthetic while eliminating low-contrast pai…
- **Why** Audit across web and mobile surfaced widespread WCAG 2.1 AA failures: primary buttons, active chips, calendar controls, and chat bubbles paired `#FFFFFF` on `#97B3AE` (`2.24:1`), ghost actions/wordmarks used `#97B3AE` on `#F0EEEA` (`1.93:1`), the…

### [0076 — Android phone startup and preview builds](../../change_log/0076-android-phone-startup-preview.md)

- **Summary** Adds `expo-dev-client`, an `android:device` install path, and preview APK packaging that bundles JavaScript so physical phones are not stuck on the Metro “Unable to load script” red screen when USB forwarding drops.
- **Why** EAS `development` requested a development client without the dependency, and default start scripts did not force Expo Go once a custom client exists.

### [0075 — Chat composer keyboard gap](../../change_log/0075-chat-composer-keyboard-gap.md)

- **Summary** Adds a 64px comfort gap above the software keyboard so the chat composer’s typed line stays fully visible while typing on Android.
- **Why** After the first keyboard inset fix, Pixel chat still clipped about half the typed characters against the Gboard suggestion strip.

### [0074 — Android Maps env inline for MapView](../../change_log/0074-android-maps-env-inline.md)

- **Summary** Release builds still showed the Map API-key fallback after the key was provisioned because the guard read `process.env[name]` dynamically. Expo only inlines static `process.env.EXPO_PUBLIC_*` accesses into the JS bundle.
- **Why** Pixel Map tab stayed on the degrade message despite a valid `com.google.android.geo.API_KEY` in the APK manifest.

### [0073 — Mobile chat keyboard avoidance](../../change_log/0073-mobile-chat-keyboard-avoidance.md)

- **Summary** Keeps the trip chat composer visible while the software keyboard is open. Pads the chat panel from Keyboard metrics (minus safe-area bottom) and sets Android `softwareKeyboardLayoutMode` to `resize`.
- **Why** Typing in Chat covered the input: nested workspace layout + Android edge-to-edge meant SoftInput adjustResize alone did not keep the composer above the keyboard.

### [0072 — Android Maps API key guard](../../change_log/0072-android-maps-api-key-guard.md)

- **Summary** Standalone Android builds crashed when the trip Map tab mounted `react-native-maps` without `com.google.android.geo.API_KEY` in the manifest. MapCanvas now skips native MapView until `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is configured, and release/pre…
- **Why** Pixel logcat showed `IllegalStateException: API key not found` from `com.rnmaps.maps.MapView` — a process-killing native crash on Map tab.

### [0071 — Mobile profile editing](../../change_log/0071-mobile-profile-editing.md)

- **Summary** Mobile users can now edit their profile name, email, and avatar URL from the profile screen, matching the web profile modal.
- **Why** The parity audit found the mobile profile screen was read-only while web users could update account details.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0070 — Mobile itinerary place coordinates](../../change_log/0070-mobile-itinerary-place-coordinates.md)

- **Summary** Mobile itinerary activity forms now preserve location metadata needed by maps and day-route planning: latitude, longitude, and Google Place IDs.
- **Why** The parity audit found that mobile-created stops could have plain location text but no coordinates, leaving map pins and route planning empty for those stops.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.

### [0069 — Mobile invite share](../../change_log/0069-mobile-invite-share.md)

- **Summary** Added a native share action beside the mobile trip invite code. Trip members can now send a `wandersync://join/{code}` link from the workspace header.
- **Why** The parity audit found mobile showed the invite code but did not provide an easy share flow, while the web app exposes invite links more directly.
- **Architecture decisions** Undocumented in the PR.
- **Edge cases** Undocumented in the PR.
