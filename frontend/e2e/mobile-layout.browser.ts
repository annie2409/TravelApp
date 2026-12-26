import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  MOBILE_VIEWPORT,
  MOBILE_WIDE_VIEWPORT,
  assertNoHorizontalOverflow,
  assertVisibleInViewport,
  installMockedSession,
  installOfflineAppShell,
} from './helpers/mobileAuth';

test.describe('mobile web layout @ 390x844', () => {
  test.use({
    viewport: MOBILE_VIEWPORT,
    isMobile: true,
    hasTouch: true,
  });

  test('auth shell CTAs stay usable without horizontal overflow', async ({
    page,
    baseURL,
  }) => {
    await installOfflineAppShell(page, baseURL);

    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
    await assertVisibleInViewport(page, page.getByRole('button', { name: 'Continue with Google' }));
    await assertVisibleInViewport(page, page.getByRole('button', { name: 'Continue with Email' }));
    await assertNoHorizontalOverflow(page);

    await page.goto('/login/verify?error=access_denied');
    await expect(page.getByRole('button', { name: 'Go Back to Sign In' })).toBeVisible();
    await assertVisibleInViewport(page, page.getByRole('button', { name: 'Go Back to Sign In' }));
    await assertNoHorizontalOverflow(page);
  });

  test('dashboard, places, and trip itinerary stay within the phone width', async ({
    page,
    baseURL,
  }) => {
    await installMockedSession(page, baseURL);

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Your Trips' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'New Trip' })).toBeVisible();
    await assertVisibleInViewport(page, page.getByRole('button', { name: 'New Trip' }));
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'New Trip' }).click();
    await expect(page.getByRole('heading', { name: 'New Trip' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Close' }).click();

    await page.goto('/places');
    await expect(page.getByRole('heading', { name: 'My Saved Places' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add place' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'YouTube' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Add place' }).click();
    for (const name of ['Google Maps', 'YouTube', 'Manual']) {
      await assertVisibleInViewport(page, page.getByRole('button', { name }));
    }
    await page.getByRole('button', { name: 'YouTube' }).click();
    await expect(page.getByRole('textbox', { name: 'YouTube video URL' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Close' }).click();
    await assertNoHorizontalOverflow(page);

    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Itinerary', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Add Activity' })).toBeVisible();
    await expect(page.getByText('Plan day route')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Interactive Trip Map' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByLabel('Chat').click();
    await assertNoHorizontalOverflow(page);
  });
});

test.describe('mobile web layout @ 430px', () => {
  test.use({
    viewport: MOBILE_WIDE_VIEWPORT,
    isMobile: true,
    hasTouch: true,
  });

  test('trip itinerary filter chips do not force page overflow', async ({
    page,
    baseURL,
  }) => {
    await installMockedSession(page, baseURL);
    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await expect(page.getByText('Filter:')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});
