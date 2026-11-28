# Legacy Express Google OAuth setup

For Firebase-hosted WanderSync, follow the [Supabase social sign-in setup](./supabase/README.md#social-sign-in). The steps below apply to the Express backend.

This repo is wired for Google Identity Services. The browser receives a Google ID token, sends it to `POST /api/auth/google`, and the backend verifies it with `google-auth-library` before issuing the normal WanderSync JWT.

Official references:
- [Google: verify ID tokens on your server](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- [Google: manage OAuth clients](https://support.google.com/cloud/answer/15549257)
- [Google: Sign in with Google JavaScript API](https://developers.google.com/identity/gsi/web/reference/js-reference)
- [Vercel: environment variables](https://vercel.com/docs/environment-variables)
- [Vercel CLI: `vercel env`](https://vercel.com/docs/cli/env)

## 1. Create the Google OAuth client

1. Open Google Cloud Console and go to Google Auth Platform / Clients.
2. Create a **Web application** OAuth client.
3. Add Authorized JavaScript origins:
   - `http://localhost:3000`
   - Your production Vercel frontend origin, for example `https://your-app.vercel.app`
   - Your custom production domain, if you use one
   - Any stable preview/branch domain you want to test with
4. Do not add wildcards. Google does not accept wildcard JavaScript origins, so random Vercel preview URLs must be added individually or tested through a stable preview/custom domain.
5. Copy the generated Client ID. A client secret is not used by this popup/button flow.

## 2. Configure local env files

Backend `backend/.env`:

```bash
DATABASE_URL="postgresql://postgres:password@localhost:5432/wandersync"
JWT_SECRET="generate-a-random-secret-with-at-least-32-characters"
PORT=4000
FRONTEND_URL="http://localhost:3000"
FRONTEND_URLS="http://localhost:3000"
GOOGLE_CLIENT_ID="your-google-web-client-id.apps.googleusercontent.com"
NODE_ENV="development"
```

Frontend `frontend/.env`:

```bash
NEXT_PUBLIC_API_URL="http://localhost:4000"
NEXT_PUBLIC_SOCKET_URL="http://localhost:4000"
NEXT_PUBLIC_GOOGLE_CLIENT_ID="your-google-web-client-id.apps.googleusercontent.com"
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
```

`NEXT_PUBLIC_GOOGLE_CLIENT_ID` is intentionally public. Never put API secrets in `NEXT_PUBLIC_*` variables. Restrict `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to your allowed HTTP referrers in Google Cloud.

## 3. Run the database migration

Google-only users do not have passwords, so this change adds Google account fields and makes `passwordHash` nullable. This rollout does not migrate or link legacy email/password or magic-link users into Google login.

```bash
cd backend
npm run db:generate
npm run db:migrate
```

For production deploys, run Prisma migrations with your deployment process, usually:

```bash
cd backend
npm run db:generate
npx prisma migrate deploy
```

## 4. Configure Vercel and backend deploy env

Frontend Vercel project variables:

```bash
NEXT_PUBLIC_API_URL=https://your-backend.example.com
NEXT_PUBLIC_SOCKET_URL=https://your-backend.example.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your-google-maps-api-key
```

Backend deployment variables, wherever the Express backend is hosted:

```bash
DATABASE_URL=your-production-postgres-url
JWT_SECRET=generate-a-random-secret-with-at-least-32-characters
FRONTEND_URL=https://your-production-frontend.example.com
FRONTEND_URLS=https://your-production-frontend.example.com,https://your-preview-domain.example.com
GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
NODE_ENV=production
```

Use `FRONTEND_URL` as the canonical app URL for magic links. Use `FRONTEND_URLS` as the comma-separated CORS and Socket.io allowlist.

After changing Vercel env vars, redeploy. Vercel applies env var changes only to new deployments.

## 5. Verify the flow

1. Start Postgres and run the backend/frontend locally.
2. Open `http://localhost:3000/login`.
3. Confirm the Google button renders.
4. Sign in with a Google account.
5. Confirm you land on `/dashboard`.
6. Confirm a `users` row exists with `googleId` populated and `emailVerified=true`.
7. Test the deployed frontend with the exact origin registered in Google Cloud.

Common failures:
- `origin_mismatch`: add the exact frontend origin to the Google OAuth client.
- `Authentication is not configured correctly.`: set `GOOGLE_CLIENT_ID` and `JWT_SECRET` on the backend.
- Google button missing: set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on the frontend and redeploy.
- Browser CORS error: add the frontend origin to backend `FRONTEND_URLS`.
- `This email is registered on an unsupported legacy account.`: the email already exists without `googleId`. Existing non-Google accounts are intentionally not supported by this OAuth rollout.
