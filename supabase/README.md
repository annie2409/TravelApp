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
required in this mode. The frontend host can be Vercel or Cloudflare Workers.
See the [Cloudflare deployment runbook](../CI_CD.md#cloudflare-frontend) for preview configuration.

## Rollout

1. Back up any existing database before applying migrations. Run the SQL files in
   `migrations/` in filename order using the Supabase SQL Editor or migration CLI.
   The first migration bootstraps an empty database and skips an imported Prisma
   schema. The second links verified Supabase identities to existing app profiles,
   preserves app IDs, and adds grants, RLS policies, transactional RPCs, and
   private Realtime invalidations. Do not rerun the second migration manually.
2. Enable Google under Authentication → Sign In / Providers. Set the same Web
   Client ID as `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. The app uses Google's ID token
   with `signInWithIdToken`; no OAuth redirect flow or service-role key is used
   by the frontend. Keep nonce checking enabled.
3. Set Auth Site URL to `https://wandersync.hobi.com.au` and allow
   `https://wandersync.hobi.com.au/login/verify` for email redirects. Configure
   production SMTP before relying on email links; default Supabase email delivery
   is restricted and rate limited. The callback consumes Supabase's session
   instead of an Express magic-link JWT.
4. In Realtime settings, disable public channels. App channels use `private: true`
   with membership policies on `realtime.messages`; database triggers send only
   invalidations, and clients reload data under RLS.
5. Configure Vercel and local development:

   ```dotenv
   NEXT_PUBLIC_BACKEND=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://sbechhqaapdxqutrjtqt.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-or-legacy-anon-key>
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=<existing-google-web-client-id>
   ```

   Rebuild/redeploy Next.js after changing these public build-time variables.
   `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` are ignored for app API and
   realtime operations in Supabase mode. Never put a secret/service-role key in
   a `NEXT_PUBLIC_*` variable.
6. Test Google login, refresh, logout, create/join a trip using two accounts,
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
