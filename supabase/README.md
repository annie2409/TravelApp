# WanderSync on Supabase

The single staging environment uses the existing project `sbechhqaapdxqutrjtqt` for Auth, PostgreSQL, PostgREST and private Realtime. The hosted project contains shared application data. Tests apply migrations to a local database on the GitHub runner.

## Social sign-in

Enable Google in **Authentication → Sign In / Providers**. Configure the team's Google Web client ID and matching secret there, keeping the active Web client first if multiple IDs are accepted. Register this **Authorized redirect URI** in Google Cloud:

```text
https://sbechhqaapdxqutrjtqt.supabase.co/auth/v1/callback
```

Add these exact app callbacks to **Authentication → URL Configuration → Redirect URLs**:

```text
https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify
wandersync://login/callback
```

Web and mobile both use the **same Supabase Google provider** (`auth.signInWithOAuth({ provider: 'google' })`). Do not add a separate mobile Google client — Google returns to Supabase’s callback (`…/auth/v1/callback`), then Supabase redirects to the app URL above. Mobile opens that hosted OAuth URL in an auth session and completes PKCE via `exchangeCodeForSession`. Magic links use the same redirect allowlist.

Existing installations may still use the previously configured Site URL. Supabase's built-in email service restricts recipients and rate-limits sends. Use a configured SMTP provider for general email delivery. Keep nonce and verified-email checks enabled. [Supabase Google configuration](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Database and Realtime

Versioned SQL in `migrations/` owns the application schema, grants, RLS, database functions and broadcast triggers. Keep channels private in Realtime settings. The SQL suites in `tests/` verify trip isolation and collaboration using different database identities. Run them only on the disposable local database.

The original schema was installed using the dashboard SQL Editor. Its migration history may need a one-time reconciliation against the deployed schema before enabling CLI releases. Never replay the mixed historical schema over existing trips or mark unknown migrations applied. See the [staging runbook](../CI_CD.md).
