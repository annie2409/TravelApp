import { expect, test } from '@playwright/test';

/**
 * Rapid randomized navigation across public/auth shell routes.
 * Catches crash-on-thrash issues in the Next.js client shell.
 */
function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROUTES = [
  '/login',
  '/login/verify',
  '/login/verify?error=access_denied',
  '/dashboard',
  '/places',
  '/trip/fuzz-trip-a',
  '/trip/fuzz-trip-b',
  '/join/ABCD12',
  '/',
];

test('rapid randomized navigation does not crash the shell', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (url.pathname.startsWith('/auth/v1/')) {
      return route.fulfill({ json: {} });
    }
    return route.abort();
  });

  const rand = mulberry32(0x71a7e1);
  for (let i = 0; i < 24; i += 1) {
    const path = ROUTES[Math.floor(rand() * ROUTES.length)];
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
  }

  expect(errors, `page errors during nav fuzz: ${errors.join(' | ')}`).toEqual([]);
});
