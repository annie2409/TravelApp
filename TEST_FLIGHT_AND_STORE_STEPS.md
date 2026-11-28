# TestFlight & store release — operator steps

Operator runbook for shipping **WanderSync** (`wandersync-mobile`) to Apple TestFlight / App Store and Google Play. Work from a Mac; cloud builds run on EAS.

**Do not commit secrets** (`.p8`, Play JSON keys, keystores, `.env`). Keep them in EAS credentials / local gitignored files only.

| Identifier | Value |
|---|---|
| Expo account / project | `bennyhwanggggg/wandersync-mobile` |
| EAS project ID | `5a2a0690-f96b-4424-8db1-085a3a872263` |
| Expo dashboard | https://expo.dev/accounts/bennyhwanggggg/projects/wandersync-mobile |
| iOS bundle ID | `com.wandersync.mobile` |
| Android application ID | `com.wandersync.mobile` |
| URL scheme / auth callback | `wandersync://login/callback` |
| App display name | WanderSync |

Related: [`mobile/store/README.md`](./mobile/store/README.md) · [`mobile/eas.json`](./mobile/eas.json) · [Google OAuth consent branding](./GOOGLE_OAUTH_CONSENT_BRANDING.md).

---

## Where you are now (operator status)

| Step | Status |
|---|---|
| EAS project linked (`bennyhwanggggg/wandersync-mobile`), `eas.json`, bundle id `com.wandersync.mobile` | **Done** (incl. PR #25) |
| EAS `EXPO_PUBLIC_*` Supabase env (dev / preview / production) | **Done** — verified on a **preview** build |
| Local gitignored `mobile/.env` | **Done** |
| Supabase allowlist `wandersync://login/callback` | **Done** (Benny) |
| **Apple ASC API key (`.p8` + Key ID + Issuer ID) → `eas credentials` / Expo dashboard** | **← NEXT — remaining blocker for iOS submit / TestFlight upload** |
| Apple Developer Program membership (if not already active on the shipping Apple ID) | Required before ASC app + API key |
| App Store Connect app for `com.wandersync.mobile` | Required before / with API key path |
| Google Play Console + service account JSON → EAS | Not started (Android path) |
| Store listing assets / privacy / ratings | Draft notes in §7 + `mobile/store/` |

**Emphasized next action:** complete **§3** (membership if needed) then **§4** end-to-end — create the App Store Connect API key and attach it with `eas credentials` (or the Expo dashboard). Until that is done, `eas submit --platform ios` cannot upload to TestFlight.

---

## Checklist overview

- [x] **Prerequisites** (EAS link, `eas.json`, bundle IDs, EAS `EXPO_PUBLIC_*`, local `.env`) — §1
- [x] **Supabase allowlist** `wandersync://login/callback` — §2
- [ ] Apple Developer Program membership — §3
- [ ] **App Store Connect app + ASC API key → EAS credentials** — §4 ← **do this next**
- [ ] EAS iOS build → TestFlight → review / release — §5
- [ ] Google Play Console + service account → EAS — §6
- [ ] Store listing assets / privacy / ratings — §7
- [ ] Run build/submit commands from `mobile/` — §8

---

## 1. Prerequisites already done

Do **not** redo unless something was reset.

| Item | Status | Notes |
|---|---|---|
| EAS project linked | Done | `extra.eas.projectId` + `owner: bennyhwanggggg` in `mobile/app.json` (PR #25) |
| Expo slug | Done | `wandersync-mobile` |
| `mobile/eas.json` | Done | Profiles: `development`, `preview`, `production`; Android submit defaults to `internal` / `draft` |
| Bundle / package ID | Done | `com.wandersync.mobile` (iOS + Android) |
| Scheme | Done | `wandersync` → `wandersync://login/callback` |
| EAS env `EXPO_PUBLIC_SUPABASE_URL` | Done | development / preview / production |
| EAS env `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Done | same environments |
| Env verified in preview build | Done | Operator confirmed preview build picked up EAS env |
| Local `mobile/.env` | Done | Gitignored; Expo Go / local only. Never commit |

Confirm:

```bash
cd mobile
npx eas-cli@latest env:list
git check-ignore -v mobile/.env
```

---

## 2. Supabase allowlist — `wandersync://login/callback` ✅ DONE

**Status: completed by Benny.** Deep-link auth callback is allowlisted. Re-check only if OAuth redirects fail or the Supabase project is recreated.

### Where / how (re-verify only)

1. [Supabase Dashboard](https://supabase.com/dashboard) → WanderSync project (host matches `EXPO_PUBLIC_SUPABASE_URL`).
2. **Authentication** → **URL Configuration** (Redirect URLs).
3. Confirm Redirect URLs includes exactly: `wandersync://login/callback`
4. **Authentication** → **Providers** → **Google** stays shared with web (no separate mobile OAuth client for the current Expo browser flow).

App constants: `authRedirectUrl` in `mobile/src/lib/supabase.ts` and `app.json` `scheme: "wandersync"` must stay aligned.

If Google’s consent UI shows `*.supabase.co` instead of a product name, that is **Google Cloud OAuth consent screen** branding (not Expo). See [`GOOGLE_OAUTH_CONSENT_BRANDING.md`](./GOOGLE_OAUTH_CONSENT_BRANDING.md). Do not hardcode the temporary name WanderSync until the final product name is decided.

---

## 3. Apple Developer Program membership

Required before App Store Connect apps, distribution certs, ASC API keys, and TestFlight.

### Enroll

1. [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/)
2. Sign in with the Apple ID that will own/administer the team.
3. Choose **Individual** or **Organization** (org needs D-U-N-S + legal verification).
4. Accept license, pay, complete identity verification.

### Cost & notes (confirm on Apple’s site at enroll time)

- **Annual fee**: typically **USD $99 / year** (local tax may apply).
- Membership must stay active for updates / new TestFlight uploads.
- Apple ID **2FA** required.
- Enrollment does not require a physical iPhone; TestFlight testing does.

### Wait times

- **Individual**: often **24–48 hours** after payment (sometimes same day).
- **Organization**: commonly **several days to 1–2+ weeks**.
- Status: [developer.apple.com/account](https://developer.apple.com/account).

### What you get

- Certificates, Identifiers & Profiles
- Register App ID `com.wandersync.mobile`
- App Store Connect (apps, TestFlight, App Review)
- Signing assets (EAS can manage these)
- Note your **Team ID** after approval (Membership details)

---

## 4. App Store Connect + ASC API key → EAS  ← **REMAINING / DO NEXT**

This section is the **critical remaining iOS path**. Preview builds and EAS env are already verified; **store upload / TestFlight still need** an App Store Connect app, an ASC API key, and those credentials attached to EAS.

### 4.1 Register the App ID (if missing)

1. [developer.apple.com/account](https://developer.apple.com/account) → **Certificates, Identifiers & Profiles** → **Identifiers**.
2. **+** → **App IDs** → **App**.
3. Description: `WanderSync`.
4. Bundle ID: **Explicit** → `com.wandersync.mobile`.
5. Enable capabilities later as needed → **Register**.

### 4.2 Create the app in App Store Connect

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → **+** → **New App**.
2. Platforms: **iOS**.
3. Name: `WanderSync` (must be unique; adjust if taken).
4. Primary language: e.g. English (Australia) or English (U.S.).
5. Bundle ID: `com.wandersync.mobile`.
6. SKU: e.g. `wandersync-mobile` (internal).
7. **Create**.

Record the numeric **Apple ID**: app → **App Information** → **General Information** → Apple ID (optional later as `ascAppId` in `eas.json` submit — IDs only, never secrets).

### 4.3 Create the App Store Connect API key (`.p8`) — **required for EAS Submit**

Without this key (or an interactive Apple login every time), `eas submit --platform ios` cannot push builds into App Store Connect / TestFlight.

1. App Store Connect → **Users and Access** (top nav).
2. **Integrations** tab → **App Store Connect API** → **Team Keys**.
3. **Generate** / **+**.
4. Name: e.g. `EAS WanderSync`.
5. Access: **Admin** (simplest first ship) or **App Manager** with access to this app.
6. **Generate**.
7. **Download the `.p8` once** — Apple will not show it again. Store outside the repo (password manager / encrypted disk). **Never commit.**
8. Copy from the keys page:
   - **Key ID** (e.g. `AB12CD34EF`)
   - **Issuer ID** (UUID shown at the top of the API Keys page)

You need all three: **Issuer ID**, **Key ID**, **`.p8` file**.

### 4.4 Attach the ASC API key to EAS — **primary remaining operator action**

#### Option A — CLI on your Mac (recommended)

```bash
cd mobile
npx eas-cli@latest login          # account: bennyhwanggggg
npx eas-cli@latest credentials
```

Interactive flow (follow prompts; wording varies slightly by eas-cli version):

1. Select platform **iOS**.
2. Select profile **`production`** (App Store / TestFlight upload path). Use `preview` only if configuring that profile’s creds separately.
3. For **distribution credentials**: prefer **Let EAS manage** / generate distribution certificate + App Store provisioning profile for `com.wandersync.mobile` unless you must reuse existing Apple certs.
4. For **App Store Connect API Key** (submission):
   - Choose to **set up / upload** an ASC API key.
   - Paste **Issuer ID**.
   - Paste **Key ID**.
   - Provide the path to the downloaded **`.p8`** file.
5. Confirm the Expo project shows iOS credentials configured for this bundle ID.

Verify later with:

```bash
npx eas-cli@latest credentials -p ios
```

#### Option B — Expo dashboard

1. Open https://expo.dev/accounts/bennyhwanggggg/projects/wandersync-mobile
2. Go to **Credentials** (project credentials / iOS).
3. Select bundle identifier `com.wandersync.mobile`.
4. Upload / link the **App Store Connect API Key** (Issuer ID, Key ID, `.p8`).
5. Confirm distribution cert + provisioning are present (or let EAS create them on next build).

#### Optional `eas.json` submit metadata (no secrets)

After you have the numeric ASC App ID, you may add:

```json
"submit": {
  "production": {
    "ios": {
      "ascAppId": "YOUR_NUMERIC_APPLE_ID"
    },
    "android": {
      "track": "internal",
      "releaseStatus": "draft"
    }
  }
}
```

**Never** put Key ID, Issuer ID, `.p8` paths, or keystore passwords into git. Those live only in EAS credentials / your secret store.

### 4.5 Done criteria for §4

You can proceed to §5 when all are true:

- [ ] ASC app exists for `com.wandersync.mobile`
- [ ] ASC API key created; `.p8` backed up offline
- [ ] Key attached via `eas credentials` **or** Expo dashboard
- [ ] EAS can manage (or already has) iOS distribution cert + App Store profile

---

## 5. EAS iOS build → TestFlight → App Review

Depends on **§4 complete** for submit. Builds can run earlier; **upload to TestFlight needs ASC credentials**.

### 5.1 Build

```bash
cd mobile
npx eas-cli@latest build --platform ios --profile production
```

Notes:

- `eas.json` → `"requireCommit": true` — clean committed tree.
- Production uses remote `"autoIncrement": true` for build numbers.
- Preview (internal dist, already used to verify env):

```bash
npx eas-cli@latest build --platform ios --profile preview
```

### 5.2 Submit → App Store Connect / TestFlight

```bash
cd mobile
npx eas-cli@latest submit --platform ios --profile production --latest
```

Uses the ASC API key from §4. Processing in ASC often **15–60+ minutes**.

### 5.3 TestFlight — internal

1. ASC → app → **TestFlight**.
2. Wait for **Ready to Test** (answer export/encryption questions on first build).
3. **Internal Testing** group → assign build → testers use TestFlight app (ASC users).

### 5.4 TestFlight — external

1. **External Testing** group → add testers / public link.
2. Beta App Information + What to Test.
3. **Beta App Review** for first external build.
4. After approval, external testers install via TestFlight.

### 5.5 App Review & release

1. Finish listing (§7).
2. **Pricing and Availability**.
3. Attach build → **Add for Review** → answer compliance questions → **Submit for Review**.
4. Typical review **24–48 hours** (can be longer).
5. Release manually or automatically after approval.

---

## 6. Google Play Console — app, service account, EAS, tracks

### 6.1 Developer account

1. [play.google.com/console](https://play.google.com/console) → one-time registration fee (historically **USD $25**; confirm at signup).
2. Complete identity verification (can take **days**).

### 6.2 Create the app

1. **Create app** → name `WanderSync` → complete declarations.
2. First AAB upload locks application id to `com.wandersync.mobile`.

### 6.3 Service account + Play Developer API

1. Play Console → **Setup** → **API access** → link/create Google Cloud project.
2. Cloud Console → enable **Google Play Android Developer API**.
3. **IAM** → **Service accounts** → create (e.g. `eas-play-submit`) → **Keys** → **JSON** download. **Never commit.**
4. Play Console API access → grant the service account access to the app with at least:
   - View app information
   - Release to testing tracks
   - Release to production (when ready)

### 6.4 `eas credentials` (Android) + keystore

```bash
cd mobile
npx eas-cli@latest credentials
```

1. Platform **Android** → profile **`production`**.
2. **Keystore**: prefer EAS-generated; **download and back up** when offered (losing it blocks updates).
3. Attach the **Google service account JSON** for submit.

`eas.json` already defaults Android submit to track `internal`, `releaseStatus: draft`.

### 6.5 Build, submit, promote

```bash
cd mobile
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest submit --platform android --profile production --latest
```

1. Play Console → **Internal testing** → complete draft release → rollout.
2. Add testers / opt-in link.
3. Optional closed/open testing, then **Production** after §7 policy forms.
4. First production review often **a few days**.

---

## 7. Store listing checklist

Reuse drafts under `mobile/store/` where present.

### Both platforms

- [ ] App name & subtitle / short description
- [ ] Full description
- [ ] Privacy policy URL (HTTPS, public)
- [ ] Support URL or email
- [ ] Category: Travel
- [ ] Screenshots (§ below)
- [ ] Icon — `mobile/assets/icon.png` (1024²)
- [ ] Age / content rating questionnaire
- [ ] Data safety / App Privacy labels matching real collection (Supabase auth, etc.)
- [ ] Reviewer login instructions if auth required
- [ ] Export / encryption answers consistent with HTTPS-only

### Screenshots

Portrait 9:16, light mode, no debug banners.

| # | Scene |
|---|---|
| 1 | Home / signed-in shell |
| 2 | Login |
| 3 | Trips dashboard |
| 4 | Trip itinerary |
| 5 | Map / pins |
| 6 | Profile / settings |

**iOS:** provide required device sizes ASC prompts for (commonly 6.7" / 6.5").  
**Android:** ≥2 phone screenshots + **feature graphic 1024×500**.

### Apple-specific

- [ ] App Privacy labels
- [ ] Age Rating
- [ ] Review contact + notes
- [ ] Pricing
- [ ] Encryption compliance
- [ ] Build selected → Ready for Review

### Google-specific

- [ ] Store listing + feature graphic
- [ ] IARC content rating
- [ ] Target audience / other declarations
- [ ] Data safety + Advertising ID declaration
- [ ] Countries / device categories
- [ ] Internal → production promotion path

Draft subtitle: *Plan trips together, on the go.* Confirm final privacy/support URLs before submit.

---

## 8. Commands from `mobile/`

```bash
cd /path/to/TravelApp/mobile
npx eas-cli@latest login
```

### Env & credentials

```bash
npx eas-cli@latest whoami
npx eas-cli@latest env:list
npx eas-cli@latest credentials          # interactive hub — use for ASC API key (§4.4)
npx eas-cli@latest credentials -p ios   # inspect iOS creds after attaching key
npx eas-cli@latest credentials -p android
```

### Builds

```bash
npx eas-cli@latest build --platform ios --profile development
npx eas-cli@latest build --platform android --profile development

npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform android --profile preview

npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform all --profile production
```

### Submit (iOS needs §4 ASC API key first)

```bash
npx eas-cli@latest submit --platform ios --profile production --latest
npx eas-cli@latest submit --platform android --profile production --latest
```

| Flag | Purpose |
|---|---|
| `--latest` | Most recent successful build |
| `--id <build-id>` | Specific EAS build |
| `--auto-submit` | Submit when build finishes (creds must exist) |
| `--non-interactive` | CI; preconfigured credentials only |

```bash
npx eas-cli@latest build --platform all --profile production --auto-submit
```

### Local gates before store builds

```bash
cd mobile
npm ci
npx tsc --noEmit
node ./scripts/verify-foundation.mjs
```

CI: [`.github/workflows/mobile.yml`](./.github/workflows/mobile.yml).

---

## Security reminders

- Never commit: `mobile/.env`, ASC `.p8`, Play JSON, Android keystore / passwords.
- Prefer EAS-managed credentials + offline encrypted backup of keystores and API keys.
- Rotate ASC / Play keys if leaked; revoke in ASC / Google Cloud; re-upload to EAS.
- `EXPO_PUBLIC_*` publishable keys are expected client-side; never put service-role keys in the mobile app.

---

## Suggested operator order

1. ~~Prerequisites / EAS env / preview verify~~ ✅  
2. ~~Supabase redirect allowlist~~ ✅  
3. Apple Developer enrollment (if needed) — §3  
4. **ASC app + API key → `eas credentials` / Expo dashboard — §4 (NEXT)**  
5. `eas build` iOS production → `eas submit` → TestFlight — §5  
6. Play Console + service account → Android `eas credentials` — §6  
7. Finish listing / privacy / ratings — §7 — then public release  
