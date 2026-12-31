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

  test('trip category picker and Add Activity fit on the same row', async ({
    page,
    baseURL,
  }) => {
    await installMockedSession(page, baseURL);
    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    const category = page.getByRole('combobox', { name: 'Filter activities by category' });
    await assertVisibleInViewport(page, category);
    await category.selectOption('Attraction');
    await expect(category).toHaveValue('Attraction');
    await category.selectOption('All');
    await assertNoHorizontalOverflow(page);
  });
});

test('trip controls are aligned and menus stay within the viewport', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL);
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  const settings = page.getByRole('button', { name: 'Trip settings' });
  const add = page.getByRole('button', { name: '+ Add Activity' });
  await expect(page.getByRole('group', { name: 'Itinerary view' })).toHaveCount(0);
  await expect(page.locator('.fc-header-toolbar')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Daily agenda' })).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Export', exact: true });
  const maps = page.getByRole('button', { name: 'Export to Google Maps' });
  const calendar = page.getByRole('button', { name: 'Export itinerary to Google Calendar' });

  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 760 });
    await assertVisibleInViewport(page, settings);
    await assertVisibleInViewport(page, trigger);
    const addBox = await add.boundingBox();
    const exportBox = await trigger.boundingBox();
    if (!addBox || !exportBox) throw new Error('Missing itinerary controls');
    expect(exportBox.x - addBox.x - addBox.width).toBeGreaterThanOrEqual(8);
    const center = (box: { y: number; height: number }) => box.y + box.height / 2;
    expect(Math.abs(center(exportBox) - center(addBox))).toBeLessThan(1);
    await assertNoHorizontalOverflow(page);
  }

  await page.setViewportSize({ width: 320, height: 640 });
  await expect(maps).toHaveCount(0);
  await expect(calendar).toHaveCount(0);
  await trigger.click();
  await assertVisibleInViewport(page, calendar);
  await assertVisibleInViewport(page, maps);
  const options = page.getByRole('dialog', { name: 'Export itinerary' })
    .getByRole('button', { name: /Google/ });
  await expect(options).toHaveCount(2);
  // Read both bounds in one frame, even while the sheet is sliding into view.
  const gap = await options.evaluateAll(([a, b]) =>
    b.getBoundingClientRect().top - a.getBoundingClientRect().bottom
  );
  expect(gap).toBeGreaterThanOrEqual(12);
  await assertNoHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();

  await settings.click();
  await assertVisibleInViewport(page, page.getByRole('button', { name: 'Edit trip dates' }));
  await assertVisibleInViewport(page, page.getByRole('button', { name: 'Invite' }));
  await assertNoHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await expect(page.locator('.fc-header-toolbar')).toBeVisible();
  await assertNoHorizontalOverflow(page);
});
