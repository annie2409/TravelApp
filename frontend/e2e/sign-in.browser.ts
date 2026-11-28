import { expect, test } from '@playwright/test';

test('recovers from declined Google consent and requests an email sign-in link', async ({ page, baseURL }) => {
  // Isolate the browser flow from hosted providers and real inboxes.
  const email = 'browser-check@example.test';
  const requests: string[] = [];
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === baseURL) return route.continue();
    if (url.pathname === '/auth/v1/otp' && request.method() === 'POST') {
      requests.push(request.postDataJSON().email);
      expect(url.searchParams.get('redirect_to')).toBe(baseURL + '/login/verify');
      return route.fulfill({ json: {} });
    }
    return route.abort();
  });

  await page.goto('/login/verify?error=access_denied');
  await expect(page.getByText('Sign-in was declined.', { exact: false })).toBeVisible();
  await expect(page).toHaveURL(baseURL + '/login/verify');
  await page.getByRole('button', { name: 'Go Back to Sign In' }).click();
  await expect(page).toHaveURL(baseURL + '/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();

  const address = page.getByLabel('Email Address');
  const submit = page.getByRole('button', { name: 'Continue with Email' });
  await address.fill('invalid');
  await submit.click();
  await expect(page.locator('input:invalid')).toBeVisible();
  await address.fill(email);
  await submit.click();
  await expect(page.getByText('Check your inbox!')).toBeVisible();
  expect(requests).toEqual([email]);
});
