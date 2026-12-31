# Change Log

This folder is the project's running journal of **major features** and
**breaking changes**. Every PR that ships a notable change must add a new
entry here. See [`../AGENTS.md` §6](../AGENTS.md#6-change-log-workflow-mandatory).

## Index

| ID | Date (UTC) | Title | Type |
|---|---|---|---|
| [0001](./0001-initial-architecture-docs.md) | 2026-05-10 | Initial architecture docs, Agent guide, change-log scaffold, testing & CI/CD | docs / infra |
| [0002](./0002-product-spec.md) | 2026-05-10 | Add PRODUCT_SPEC.md (intelligent travel planning) | docs |
| [0003](./0003-place-library-mvp.md) | 2026-05-10 | Place Library MVP (Slice 1: F1.3, F2, F6.1-2, F7) | feat |
| [0004](./0004-agents-md-and-gitignore.md) | 2026-05-10 | AGENTS.md + comprehensive root .gitignore | docs / infra |
| [0005](./0005-rename-agent-md-to-agents-md.md) | 2026-05-10 | Rename Agent.md → AGENTS.md (single source of truth) | docs / refactor |
| [0006](./0006-cicd-uplift.md) | 2026-05-10 | CI/CD uplift: split test stages, security scans, immutable releases, CI_CD.md | infra / docs |
| [0007](./0007-architecture-cicd-section.md) | 2026-05-10 | Architecture.md §5.6: envisioned CI/CD pipeline + per-step purpose | docs |
| [0008](./0008-agent-harness.md) | 2026-07-18 | Agent harness context pack, recent-change refresh, and harness CI | infra / docs |
| [0009](./0009-google-oauth-login.md) | 2026-07-18 | Google OAuth login | feat |
| [0010](./0010-supabase-backend.md) | 2026-10-19 | Supabase backend migration | feat / infra |
| [0011](./0011-trip-date-validation.md) | 2026-11-15 | Trip date validation | fix |
| [0012](./0012-opening-status.md) | 2026-11-17 | Correct place opening status | fix |
| [0013](./0013-login-after-sign-out.md) | 2026-11-17 | Fix login crash after sign-out | fix |
| [0014](./0014-trip-collaboration.md) | 2026-11-17 | Trip activity notifications and comment threads | feat |
| [0015](./0015-unread-trip-comments.md) | 2026-11-17 | Unread comment badges | feat |
| [0016](./0016-trip-activity-badges.md) | 2026-11-22 | Trip activity badges | feat |
| [0017](./0017-frontend-http-dependencies.md) | 2026-11-28 | Update frontend HTTP dependencies | fix |
| [0018](./0018-retire-dependency-review.md) | 2026-11-28 | Retire unsupported GitHub Dependency Review | infra |
| [0019](./0019-frontend-dependency-audit.md) | 2026-11-28 | Use advisory npm audit for frontend dependencies | infra |
| [0020](./0020-merged-pr-changelog.md) | 2026-11-28 | Record merged PRs and generate context from the journal | infra |
| [0021](./0021-firebase-app-hosting.md) | 2026-11-28 | Firebase App Hosting for the Next.js frontend | infra |
| [0022](./0022-supabase-social-sign-in.md) | 2026-11-28 | Google sign-in through Supabase | feat |
| [0023](./0023-single-staging-release.md) | 2026-11-28 | Single staging release pipeline and Express retirement | breaking |
| [0024](./0024-verify-staging-function-baseline.md) | 2026-11-28 | Recognize the verified SQL Editor migration baseline | fix |
| [0025](./0025-mobile-scaffold.md) | 2026-11-28 | Mobile Scaffold | feat / infra |
| [0026](./0026-feat-mobile-align-expo-theme-ui-with-web-brand.md) | 2026-11-28 | feat(mobile): align Expo theme/UI with web brand | feat |
| [0027](./0027-mobile-auth-shell.md) | 2026-11-28 | Mobile Auth Shell | feat |
| [0028](./0028-mobile-eas-ci-store-packaging.md) | 2026-11-28 | Mobile EAS, CI, and store packaging | infra |
| [0029](./0029-mobile-trips-dashboard.md) | 2026-11-28 | Mobile Trips Dashboard | feat |
| [0030](./0030-mobile-places-library.md) | 2026-11-28 | Mobile Places Library | feat |
| [0031](./0031-mobile-maps-shell.md) | 2026-11-28 | Mobile Maps Shell | feat |
| [0032](./0032-chore-retire-redundant-vercel-frontend-deployment-config.md) | 2026-11-28 | chore: retire redundant Vercel frontend deployment config | chore |
| [0033](./0033-mobile-collab-chat.md) | 2026-11-28 | Mobile Collab Chat / Voting / Comments | feat |
| [0034](./0034-mobile-places-nav.md) | 2026-11-28 | Mobile Places Nav | feat |
| [0035](./0035-document-staging-deployments-and-verified-release-links.md) | 2026-11-28 | Document staging deployments and verified release links | change |
| [0036](./0036-mobile-trip-map-tab.md) | 2026-11-28 | Mobile trip map tab | feat |
| [0037](./0037-mobile-notifications-inbox.md) | 2026-11-28 | Mobile Notifications Bell / Inbox | feat |
| [0038](./0038-feat-mobile-profile-screen-sign-out.md) | 2026-11-28 | feat(mobile): profile screen + sign-out | feat |
| [0039](./0039-mobile-offline-active-trip-read.md) | 2026-11-28 | Mobile offline active-trip read | feat |
| [0040](./0040-chore-mobile-link-eas-projectid-and-ignore-env.md) | 2026-11-28 | chore(mobile): link EAS projectId and ignore .env | chore |
| [0041](./0041-docs-testflight-and-store-operator-steps.md) | 2026-11-28 | docs: TestFlight and store operator steps | docs |
| [0042](./0042-docs-google-oauth-consent-branding.md) | 2026-11-28 | docs: Google OAuth consent branding | docs |
| [0043](./0043-youtube-to-itinerary.md) | 2026-11-29 | YouTube → itinerary MVP | feat |
| [0044](./0044-google-maps-takeout-import.md) | 2026-11-29 | Google Maps Takeout / list import (F1.1–F1.4) | feat |
| [0045](./0045-feat-one-click-day-route-planner.md) | 2026-11-29 | feat: one-click day route planner | feat |
| [0046](./0046-calendar-ics-export-and-fixes.md) | 2026-11-29 | Calendar ICS export and interactivity fixes | feat / fix |
| [0047](./0047-fix-presence-after-subscribe.md) | 2026-11-30 | Fix trip presence callbacks after subscribe() | fix |
| [0048](./0048-ci-journey-and-fuzz-tests.md) | 2026-11-30 | CI core journey and fuzz tests | infra / test |
| [0049](./0049-fix-dashboard-nested-trip-card-button.md) | 2026-11-30 | Fix nested button in dashboard trip cards | fix |
| [0050](./0050-wire-youtube-data-api-key-into-app-hosting-runtime.md) | 2026-11-30 | Wire YOUTUBE&#95;DATA&#95;API&#95;KEY into App Hosting runtime | change |
| [0051](./0051-gemini-extract-and-plan-notes.md) | 2026-11-30 | Gemini extract and plan notes (free tier) | feat |
| [0052](./0052-wire-gemini-api-key-into-app-hosting-runtime.md) | 2026-11-30 | Wire GEMINI_API_KEY into App Hosting runtime | change |
| [0053](./0053-gcloud-secret-manager-env-pull.md) | 2026-11-30 | gcloud Secret Manager env:pull for local dev | infra |
| [0054](./0054-terraform-infra-scaffold.md) | 2026-12-05 | Terraform infra scaffold (GCP + optional Supabase) | infra |
| [0055](./0055-terraform-ci-cd-gcs-state.md) | 2026-12-05 | Terraform CI/CD + GCS remote state | infra |
| [0056](./0056-web-mobile-browser-layout.md) | 2026-12-05 | Web mobile browser layout | fix |
| [0057](./0057-docs-tech-stack.md) | 2026-12-05 | Docs: complete tech stack | docs |
| [0058](./0058-docs-local-dev-physical-android-ios-device-loop-for-expo.md) | 2026-12-06 | docs(local-dev): physical Android/iOS device loop for Expo | docs |
| [0059](./0059-expo-go-oauth-redirect.md) | 2026-12-06 | Expo Go OAuth redirect | fix |
| [0060](./0060-expo-go-force-exp-oauth-redirect.md) | 2026-12-06 | Force Expo Go exp:// OAuth redirect | fix |
| [0061](./0061-oauth-always-linking-createurl.md) | 2026-12-06 | Always Linking.createURL for OAuth redirect | fix |
| [0062](./0062-expo-go-bare-exp-oauth-redirect.md) | 2026-12-06 | Force exp:// when Expo Go reports bare | fix |
| [0063](./0063-auth-redirect-four-runtimes.md) | 2026-12-06 | Auth redirect for four runtimes | fix |
| [0064](./0064-ios-expo-modules-jsi-xcode26.md) | 2026-12-06 | Patch expo-modules-jsi for Xcode 26.2+ | fix |
| [0065](./0065-mobile-pkce-s256-webcrypto.md) | 2026-12-07 | Mobile PKCE S256 via WebCrypto polyfill | fix |
| [0066](./0066-android-standalone-untethered.md) | 2026-12-07 | Android standalone release for untethered testing | infra |
| [0067](./0067-mobile-expo-dependency-alignment.md) | 2026-12-07 | Mobile Expo dependency alignment | fix / infra |
| [0068](./0068-mobile-activity-comments.md) | 2026-12-07 | Mobile activity comments | feat |
| [0069](./0069-mobile-invite-share.md) | 2026-12-07 | Mobile invite share | feat |
| [0070](./0070-mobile-itinerary-place-coordinates.md) | 2026-12-07 | Mobile itinerary place coordinates | feat |
| [0071](./0071-mobile-profile-editing.md) | 2026-12-07 | Mobile profile editing | feat |
| [0072](./0072-android-maps-api-key-guard.md) | 2026-12-08 | Android Maps API key guard (MapView crash) | fix |
| [0073](./0073-mobile-chat-keyboard-avoidance.md) | 2026-12-08 | Mobile chat keyboard avoidance | fix |
| [0074](./0074-android-maps-env-inline.md) | 2026-12-08 | Android Maps env inline for MapView | fix |
| [0075](./0075-chat-composer-keyboard-gap.md) | 2026-12-08 | Chat composer keyboard gap | fix |
| [0076](./0076-android-phone-startup-preview.md) | 2026-12-09 | Android phone startup and preview builds | fix |
| [0077](./0077-design-system-contrast-revamp.md) | 2026-12-12 | Cross-platform 3-tier design system and WCAG AA contrast revamp | feat |
| [0078](./0078-location-suggestions-and-maps-import.md) | 2026-12-12 | Location suggestions and Google Maps link auto-fill | feat / fix |
| [0079](./0079-full-design-system-and-dark-mode.md) | 2026-12-12 | Full 3-tier design system adoption and Light/Dark Appearance settings | feat |
| [0080](./0080-agent-guide-squash-merge-rule.md) | 2026-12-12 | Codify automatic squash-and-merge PR workflow rule | docs |
| [0081](./0081-export-to-google-maps.md) | 2026-12-12 | Export to Google Maps and Google My Maps (.kml) | feat |
| [0082](./0082-activity-name-location-fallback.md) | 2026-12-12 | Default blank activity name to location name | feat |
| [0083](./0083-custom-map-sdk-theme.md) | 2026-12-12 | Custom 5-layer WanderSync Map SDK theme and decluttered chrome | feat |
| [0084](./0084-trip-share-and-invite-flow.md) | 2026-12-13 | Trip read-only share, join requests, and collaborator invite flow | feat |
| [0085](./0085-remove-optional-with-location-copy.md) | 2026-12-13 | Remove "Optional with location" copy from activity and suggestion forms | fix |
| [0086](./0086-cartoon-travel-app-icon.md) | 2026-12-13 | Joyful cartoon travel app icon across mobile and web | feat |
| [0087](./0087-mobile-keyboard-visibility.md) | 2026-12-13 | Mobile keyboard visibility across modals and typing surfaces | fix |
| [0088](./0088-native-datetime-pickers-and-activity-timezones.md) | 2026-12-13 | Native mobile date/time pickers, location-aware timezones, and Google Calendar export | feat |
| [0089](./0089-disposable-local-supabase-validation.md) | 2026-12-14 | Disposable local Supabase validation | infra |
| [0090](./0090-activity-budget-currencies.md) | 2026-12-14 | Activity budget currencies | feat |
| [0091](./0091-edit-trip-date-range.md) | 2026-12-26 | Edit trip date range and constrain activities | feat / fix |
| [0092](./0092-trip-saved-places.md) | 2026-12-24 | Map sharing and private trip shortlists | feat |
| [0093](./0093-mobile-itinerary-reminders.md) | 2026-12-30 | Mobile itinerary reminders | feat |
| [0094](./0094-itinerary-calendar.md) | 2026-12-30 | Whole-trip Google Calendar export | feat |
| [0095](./0095-airplane-brand.md) | 2026-12-30 | Bring the splash airplane to app icons and headers | feat |
| [0096](./0096-android-reminder-startup.md) | 2026-12-30 | Preserve the Android reminder database constructor | fix |
| [0097](./0097-device-calendar.md) | 2026-12-30 | Add a trip to a phone calendar | feat |
| [0098](./0098-mobile-trip-controls.md) | 2026-12-31 | Group trip settings and exports and align phone controls | feat |
| [0099](./0099-trip-notification-settings.md) | 2026-12-31 | Custom trip notification timing | feat |
| [0100](./0100-optional-trip-budget.md) | 2026-12-31 | Optional activity budgets and currencies | fix |
| [0101](./0101-map-theme-labels.md) | 2026-12-31 | Hide map theme names | fix |
| [0102](./0102-list-day-dates.md) | 2026-12-31 | Date mobile itinerary list headings | fix |
| [0103](./0103-remove-map-counts.md) | 2026-12-31 | Remove mapped location counts | fix |
| [0104](./0104-trip-google-maps-import.md) | 2026-12-31 | Import Google Maps places from a trip | feat |
| [0105](./0105-budget-toggle.md) | 2026-12-31 | Budget checkbox and currency dropdown | feat |
| [0106](./0106-activity-saved-places.md) | 2026-12-31 | Choose saved places in Add Activity | feat |
| [0107](./0107-suggest-saved-places.md) | 2026-12-31 | Suggest a place from My Places | feat |
| [0108](./0108-profile-photos.md) | 2026-12-31 | Upload profile photos | feat |
| [0109](./0109-map-smart-sequence.md) | 2026-12-31 | Smart sequence on trip maps | feat |
| [0110](./0110-itinerary-comment-counts.md) | 2026-12-31 | Show itinerary comment totals | feat |
| [0111](./0111-trip-transport-timeline.md) | 2026-12-31 | Trip transport settings and itinerary timelines | feat |
| [0112](./0112-smart-sequence-place-hours.md) | 2026-12-31 | Check Google opening hours on demand in Smart sequence | feat |
| [0113](./0113-trip-planning.md) | 2026-12-31 | Plan stays, transfers and reusable trips | feat |
| [0114](./0114-calendar-agenda.md) | 2026-12-31 | Plan trips in one calendar with the full stop agenda | feat |

---

## Rules

Every PR merged into `main` gets a record here. For meaningful changes, author
the entry during review so the rationale and trade-offs can be reviewed alongside
the code. The merged-PR workflow preserves authored entries. When a PR has no
entry of its own, the workflow creates one from the reviewed PR description and
changed paths, marks missing evidence, and refreshes the index and agent digest.

1. **Filename**: `NNNN-<kebab-slug>.md`, where `NNNN` is the next zero-padded
   integer (`0001`, `0002`, …). Never reuse an ID.
2. **Body length**: **strictly under 300 words.** Be terse — link to the PR
   and to architecture docs for depth.
3. **Index update**: append a row to the table above in the same PR.
4. **Architectural impact**: if the change adds a new layer/system/dependency,
   also update `../Architecture.md`.
5. **One feature per entry.** If a PR ships two unrelated features, write two
   entries.

## Entry Template

```markdown
# NNNN — <Short title>

- **Date (UTC)**: YYYY-MM-DD
- **PR / Commit**: <link>
- **Type**: feat | fix | refactor | docs | infra | breaking
- **Affects**: backend | frontend | mobile | infra | all

## Summary
What changed, in 2-3 sentences.

## Why
Business or technical motivation.

## How
Key implementation points (bullets). Mention new files, models,
endpoints, or socket events.

## Migration / Rollout
Any DB migrations, env vars, or runbook steps. "None" if N/A.

## Follow-ups
Optional list of next steps.
```

(Whole entry must remain **< 300 words**.)
