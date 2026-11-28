# Google OAuth consent screen branding

When users tap **Sign in with Google**, the Google consent UI may show the Supabase project host (for example `sbechhqaapdxqutrjtqt.supabase.co`) instead of a product name.

## Why this happens

Google signs users into the **OAuth client** registered for Supabase Auth. That client’s **OAuth consent screen** controls the **App name** (and related branding) users see. The redirect goes through Supabase’s hosted callback (`https://<project-ref>.supabase.co/auth/v1/callback`), so Google may also surface that host in some consent copy.

This is **Google Cloud Console** configuration — **not** Expo, Next.js, or other app code. Changing the repo alone does not fix the consent label.

## Fix (operators)

1. Open [Google Cloud Console](https://console.cloud.google.com/) for the project that owns the Web OAuth client used by Supabase (staging GCP project: `travel-app-505913`).
2. Go to **APIs & Services** → **OAuth consent screen**.
3. Set **App name** to the name users should see.
4. Fill **Application home page** and **Privacy policy** URLs if Google requires them for your publishing status.
5. Save. Changes can take a few minutes to refresh — retry Google sign-in after saving.

Related provider/callback setup: [`supabase/README.md` § Social sign-in](./supabase/README.md#social-sign-in).

## Do not hardcode WanderSync

**WanderSync** is a temporary placeholder product name. Until the final name is chosen:

- Prefer a **generic interim App name**, or **wait** and leave consent branding as-is.
- Do **not** hardcode WanderSync into Google OAuth branding or related operator copy as if it were final.

## What App name does (and does not) fix

| Users primarily see | Still may mention Supabase host |
|---|---|
| **App name** on the consent screen | Some consent / redirect copy, until a custom Auth domain sits in front of Supabase |

App name is the main user-facing brand control. A custom Auth domain is a separate follow-up if you want the host string gone entirely.

## Reminder

No pull request or code change fixes this by itself. An operator must update the Google Cloud OAuth consent screen.
