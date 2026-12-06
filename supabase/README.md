# WanderSync on Supabase

The single staging environment uses the existing project `sbechhqaapdxqutrjtqt` for Auth, PostgreSQL, PostgREST and private Realtime. The hosted project contains shared application data. Tests apply migrations to a local database on the GitHub runner.

## Social sign-in

Enable Google in **Authentication → Sign In / Providers**. Paste the Google **Web** client ID and client secret into the Supabase dashboard only — **never commit secrets to this repo**. The staging GCP project is `travel-app-505913`. Keep that Web client first if multiple IDs are accepted.

Register this **Authorized redirect URI** in Google Cloud (Supabase’s hosted callback — not the app deep link):

```text
https://sbechhqaapdxqutrjtqt.supabase.co/auth/v1/callback
```

Terraform manages the Site URL and the app callbacks under **Authentication → URL Configuration → Redirect URLs**. Edit the list in [`infra/variables.tf`](../infra/variables.tf) (`supabase_additional_redirect_urls`), not in the dashboard: the next apply deletes a URL that exists only in the dashboard. See [`docs/INFRA.md`](../docs/INFRA.md#supabase-auth-urls).

```text
https://wandersync.hobi.com.au/login/verify
https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify
wandersync://login/callback
exp://**/--/login/callback
```

`wandersync://login/callback` is for store / development builds. Expo Go cannot
claim that scheme. Under Expo Go SDK 58, Constants may report
`executionEnvironment: bare`, so the app builds
`exp://<metro-host>/--/login/callback` explicitly (USB reverse often uses
`127.0.0.1`). Keep `exp://**/--/login/callback` allowlisted; if wildcards are
rejected, add the exact Metro URL from the Expo terminal to that list instead.

**Flow (web + mobile):** app calls `auth.signInWithOAuth({ provider: 'google' })` → Google returns to Supabase (`…/auth/v1/callback`) → Supabase redirects to the allowlisted app URL. Mobile opens the Supabase OAuth URL in an auth session (`expo-web-browser`), then completes PKCE via `exchangeCodeForSession`. Do not add a separate mobile Google client SDK. Magic links share the same redirect allowlist (Expo Go magic links need the current Metro `exp://` URL allowlisted).

Existing installations may still use the previously configured Site URL. Supabase's built-in email service restricts recipients and rate-limits sends. Use a configured SMTP provider for general email delivery. Keep nonce and verified-email checks enabled. [Supabase Google configuration](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Database and Realtime

Versioned SQL in `migrations/` owns the application schema, grants, RLS, database functions and broadcast triggers. Keep channels private in Realtime settings. The SQL suites in `tests/` verify trip isolation and collaboration using different database identities. Run them only on the disposable local database.

The original schema was installed using the dashboard SQL Editor. Its migration history may need a one-time reconciliation against the deployed schema before enabling CLI releases. Never replay the mixed historical schema over existing trips or mark unknown migrations applied. See the [staging runbook](../CI_CD.md).
