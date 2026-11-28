# Supabase backend

## Current rollout status (2026-10-19)

- Project `sbechhqaapdxqutrjtqt` restored successfully; its public schema was empty.
- App tables, RPCs, RLS, column grants, and notification/realtime triggers were
  applied in one transaction using the dashboard SQL Editor.
- Google ID-token sign-in is enabled for the existing Google Web Client ID.
- Auth Site URL and email callback are set to `https://wandersync.hobi.com.au`
  and `https://wandersync.hobi.com.au/login/verify` respectively.
- Realtime is enabled with public channel access disabled.
- Hosted `/auth/v1/settings` confirms Google is enabled; anonymous REST access to
  trips is denied (HTTP 401 / SQLSTATE 42501).
- The Supabase frontend mode passes the production build and 23 tests. Local
  PostgreSQL migration/authorization checks also pass.
- **Production frontend cutover is pending.** Browser access to Vercel was
  declined, so production environment variables and deployment were not changed.
  Real Google login and two-account collaboration remain unverified end to end.
- No old Cloud SQL data has been imported; this Supabase project has no existing
  app trips. Do not present it as a completed data migration.

The applied SQL is available in the project's SQL Editor at saved query
`e052b634-e92e-4a6e-babb-89f019a12813`. Do not rerun it against the live schema.

## Design

The frontend can run entirely against Supabase Auth, PostgREST, PostgreSQL RPCs,
and private Realtime channels. No Express/Socket.io host or Edge Function is
required in this mode. For the Firebase frontend's build settings and callback
registration, see the [App Hosting runbook](../CI_CD.md#firebase-app-hosting).

## Social sign-in

The Firebase frontend uses `NEXT_PUBLIC_SUPABASE_GOOGLE_OAUTH=true`. Google sends users to the Supabase callback:

```text
https://sbechhqaapdxqutrjtqt.supabase.co/auth/v1/callback
```

1. In a team-owned Google Cloud project, create a **Web application** OAuth client. Add the Supabase callback to **Authorized redirect URIs**. In Supabase's **Authentication → Sign In / Providers → Google**, enter the new web client ID first and its matching secret. Keep the previous Google client ID in the comma-separated list so existing ID-token builds keep working. Keep nonce checks enabled. Add tester accounts if the Google consent screen is in testing. [Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
2. In **Authentication → URL Configuration**, keep the production Site URL and existing redirects. Add the exact destinations below to **Redirect URLs**. Provider secrets belong only in Supabase Auth. [Supabase redirect settings](https://supabase.com/docs/guides/auth/redirect-urls).

   - Staging: `https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify`
   - Production: `https://wandersync.hobi.com.au/login/verify`

3. On staging, complete Google sign-in in the browser that started it. Verify the dashboard shows the expected existing account and trips, refresh, then sign out. Cancel another attempt and check that it returns a sign-in error. Test an email link as well. An enabled-provider flag alone does not verify usable credentials. Roll back the frontend to its previous build or turn off the flag and rebuild to restore the Google Identity Services button; that button requires a registered JavaScript origin and its original client ID.

## Rollout

1. Back up any existing database before applying migrations. Run the SQL files in
   `migrations/` in filename order using the Supabase SQL Editor or migration CLI.
   The first migration bootstraps an empty database and skips an imported Prisma
   schema. The second links verified Supabase identities to existing app profiles,
   preserves app IDs, and adds grants, RLS policies, transactional RPCs, and
   private Realtime invalidations. Do not rerun the second migration manually.
2. Configure the hosted Google provider and exact frontend callbacks as described above.
3. Configure production SMTP for email magic links. Default Supabase email delivery
   is restricted and rate limited. The same frontend callback handles email links.
4. In Realtime settings, disable public channels. App channels use `private: true`
   with membership policies on `realtime.messages`; database triggers send only
   invalidations, and clients reload data under RLS.
5. Configure the frontend build for its target deployment:

   ```dotenv
   NEXT_PUBLIC_BACKEND=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://sbechhqaapdxqutrjtqt.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-or-legacy-anon-key>
   NEXT_PUBLIC_SUPABASE_GOOGLE_OAUTH=true
   ```

   Rebuild/redeploy Next.js after changing these public build-time variables.
   `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` are ignored for app API and
   realtime operations in Supabase mode. Never put a secret/service-role key in
   a `NEXT_PUBLIC_*` variable.
6. Test each enabled provider, refresh, logout, create/join a trip using two accounts,
   itinerary edits, chat, votes, place import/notes, and live collaboration.
   Verify a third non-member cannot access the trip.

Creating a Supabase project does **not** copy data from Cloud SQL. An empty
Supabase database starts with no trips; import the old PostgreSQL data separately
before cutover if existing trips must be retained. Apply the security migration
after importing the matching Prisma schema. Never restore over a working project
without a reviewed backup/restore plan.

## Local verification

`npm run typecheck --prefix frontend`, `npm test --prefix frontend -- --runInBand`,
`npm run lint --prefix frontend`, and `npm run build --prefix frontend`.

Run `tests/authorization.sql` with `psql -v ON_ERROR_STOP=1` against a disposable
Supabase database after the migrations. It rolls back its test rows and checks
member/non-member isolation, protected profile columns, vote totals/toggling,
ownership restrictions, and notifications. A plain PostgreSQL test database needs
test stubs for Supabase's `auth` and `realtime` schemas; those stubs are not a
replacement for the final hosted Auth/Realtime smoke test.

Leave `NEXT_PUBLIC_BACKEND=express` (or unset) to retain the legacy backend during
rollout. Legacy Express JWTs do not authenticate Supabase users: users must sign
in again after switching modes.
