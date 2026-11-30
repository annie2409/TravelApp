import { expect, test } from '@playwright/test';

/**
 * Unauthenticated core-journey smoke: public auth surfaces and
 * protected routes redirect to sign-in without crashing.
 */
test('core journey routes render or redirect safely without auth', async ({
  page,
  baseURL,
}) => {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    // Keep CI offline from hosted Supabase / Google.
    return route.abort();
  });

  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
  await expect(page.getByLabel('Email Address')).toBeVisible();

  await page.goto('/login/verify');
  await expect(page.getByRole('button', { name: 'Go Back to Sign In' })).toBeVisible();

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);

  await page.goto('/places');
  await expect(page).toHaveURL(/\/login/);

  await page.goto('/trip/00000000-0000-4000-8000-000000000001');
  await expect(page).toHaveURL(/\/login/);

  await page.goto('/');
  await expect(page).toHaveURL(/\/(login|dashboard)/);
});
