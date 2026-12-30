# WanderSync mobile store packaging

Operator checklist for TestFlight / Play internal tracks. Feature screens stay
out of scope here — this folder owns listing assets and release wiring only.

## Identifiers

| Platform | Field | Value |
|---|---|---|
| iOS | `bundleIdentifier` | `com.wandersync.mobile` |
| Android | `package` | `com.wandersync.mobile` |
| URL scheme | deep links (auth) | `wandersync://` (owned by auth) |
| Expo slug | | `wandersync-mobile` |

## One-time Expo / EAS setup

1. From `mobile/`, run `npx eas-cli@latest login` then `npx eas-cli@latest init`
   (or `eas build:configure`). This writes a real `extra.eas.projectId` into
   `app.json` — do **not** invent one in git beforehand.
2. Confirm Apple Developer + Google Play Console apps exist for
   `com.wandersync.mobile`.
3. Replace `submit.production` placeholders in `eas.json` (App Store Connect
   app id; Play service-account JSON path via EAS secrets).
4. Store public Supabase URL + publishable key as EAS env /
   `EXPO_PUBLIC_*` for preview/production profiles (never commit secrets).
5. Supabase Auth URL allowlist must include `wandersync://login/callback` and, for Expo Go local testing, `exp://**/--/login/callback`
   (see `supabase/README.md`).

## Build profiles (`eas.json`)

| Profile | Use |
|---|---|
| `development` | Metro-connected dev client / iOS simulator; Android debug APK |
| `preview` | Self-contained internal APK / iOS device build; bundles JavaScript |
| `production` | Store binaries; remote auto-increment of build numbers |

```bash
cd mobile
npx eas-cli@latest build --profile preview --platform ios
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform all
```

For Android phone testing, `npm run build:android:preview` from `mobile/`
selects the preview profile and EAS preview environment. Download and install
that APK from the build link. Close Metro and disconnect USB before checking
that the app opens. Development builds require a running Metro connection;
see [USB phone setup](../../docs/LOCAL_DEV.md#android-phone--native-development-client-usb).
Local untethered builds without EAS use
[`npm run mobile:android:release`](../../docs/LOCAL_DEV.md#android-standalone-release-untethered-testing).

Mobile CI runs Android release JavaScript export, typecheck and foundation
verification on `mobile/**` changes. Start native builds manually with the EAS
profiles above. The web app deploys separately to Firebase staging.
[Mobile CI runs](https://github.com/annie2409/TravelApp/actions/workflows/mobile.yml) · [Web release history and verification](../../CI_CD.md#verify-a-web-release).
## Brand assets

| File | Role |
|---|---|
| `../assets/icon.png` | 1024² opaque square icon with the smiling airplane on the warm splash background |
| `../assets/splash-icon.png` | Full airplane, map and route illustration on `#F0EEEA` |
| `../assets/android-icon-*.png` | Adaptive airplane foreground, `#F0EEEA` background and themed silhouette with transparent details |
| `../assets/airplane.png` | Transparent 160² mark used alongside the app name |
| `screenshots/*.png` | Draft listing captures from the Expo shell |

Regenerate icons only in this release stream; do not restyle feature UI here.

## Screenshot capture guide

Capture on a 6.7" iPhone and a Pixel-class Android at portrait 9:16.

Suggested set for beta listing (update as feature streams land):

1. **Home / signed-in shell** — brand + primary CTA (`screenshots/01-home.png`).
2. **Styled shell** — theme tokens visible (`screenshots/02-styled-shell.png`).
3. **Login** — Google + magic link (after device capture).
4. **Trips dashboard** — list / create / join (WS-Trips).
5. **Trip itinerary** — day timeline (WS-Trips).
6. **Map** — pins on active trip (WS-Maps).

Keep status bars clean; no debug banners. Prefer light mode to match
`userInterfaceStyle: light`.

## Privacy / listing copy (draft)

- **Subtitle**: Plan trips together, on the go.
- **Privacy policy URL**: publish the same policy the web staging app links
  (operator to confirm final URL before store submit).
- **Support URL**: staging contact / GitHub issues for beta testers.
- **Category**: Travel.

## Follow-ups outside this PR

- Link Expo project id + store credentials (operator).
- Maestro / RTL suites (Arch §4.4).
- Production submit after feature parity beta.
