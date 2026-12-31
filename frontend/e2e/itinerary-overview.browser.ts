import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, FIXTURE_TRIP_ID, installMockedSession } from './helpers/mobileAuth';

test('trip overview opens the full day on narrow and wide displays', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, socket => socket.close());
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  await page.getByRole('button', { name: 'Overview' }).click();
  const overview = page.getByRole('region', { name: 'Trip overview' });
  await expect(overview.getByRole('heading', { name: 'Tokyo, Japan' })).toBeVisible();
  await expect(overview).toContainText('Cherry blossoms');
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 950 });
    await assertNoHorizontalOverflow(page);
  }
  await overview.getByRole('button', { name: /Day 2.*TeamLab/ }).click();
  await expect(page.getByRole('button', { name: 'Day 2 (1)' })).toBeFocused();
  await expect(page.getByText('· 3h stay')).toBeVisible();
  await expect(page.getByText('Senso-ji Temple')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show day 2 on map' })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});

test('stay length updates the end time and flight duration applies to one leg', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, socket => socket.close());
  await page.setViewportSize({ width: 390, height: 960 });
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  await expect(page.getByRole('button', { name: 'Save Senso-ji Temple to my trip places' })).toBeEnabled();
  await page.getByRole('button', { name: 'Edit activity' }).first().click();
  const stay = page.getByLabel('Stay duration (minutes)');
  await stay.fill('45');
  await expect(page.getByText('45 min · Ends at 09:45')).toBeVisible();
  await page.keyboard.press('Escape');
  const leg = page.getByRole('combobox', { name: 'Transport from Senso-ji Temple to Ichiran Ramen' });
  await leg.selectOption('manual');
  const dialog = page.getByRole('dialog', { name: 'Travel time' });
  await dialog.getByRole('combobox').selectOption('Flight');
  await dialog.getByLabel('Travel time (minutes)').fill('180');
  await dialog.getByRole('button', { name: 'Save travel time' }).click();
  await expect(leg).toHaveValue('Flight');
  await expect(page.getByText('· 180 min')).toBeVisible();
  await expect(page.getByText('120 min short')).toBeVisible();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 980 });
    await assertNoHorizontalOverflow(page);
  }
});

test('optional side map follows the itinerary and releases the narrow layout', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, socket => socket.close());
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  const map = page.getByRole('complementary', { name: 'Itinerary map' });
  const show = page.getByRole('button', { name: 'Show map', exact: true });
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('wandersync-map-frame')).toHaveCount(0);
  await show.click();
  await expect(map.getByRole('heading', { name: 'All days map' })).toBeVisible();
  await expect(map.getByTestId('wandersync-map-frame')).toBeVisible();
  await page.getByRole('button', { name: 'Shibuya' }).click();
  await expect(map.getByRole('heading', { name: 'Ichiran Ramen' })).toBeVisible();
  await page.getByRole('button', { name: 'Day 2 (1)' }).click();
  await expect(map.getByRole('heading', { name: 'Day 2 map' })).toBeVisible();
  await expect(map.getByRole('heading', { name: 'TeamLab Planets' })).toBeVisible();
  await page.getByRole('button', { name: 'Day 3 (0)' }).click();
  await expect(map.getByText(/Add a stop with a location/)).toBeVisible();
  await page.getByRole('button', { name: 'All days (3)' }).click();
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await assertNoHorizontalOverflow(page);
  }
  await page.getByRole('button', { name: 'Day 9 (0)' }).click();
  await page.getByRole('button', { name: 'All days (3)' }).click();
  await page.evaluate(() => window.scrollTo({ top: 650, behavior: 'instant' }));
  await expect(map.getByTestId('wandersync-map-frame')).toBeInViewport();
  await page.getByRole('button', { name: 'Hide map', exact: true }).click();
  await expect(map).toHaveCount(0);
  await show.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('wandersync-map-frame')).toHaveCount(0);
  await expect(show).toBeHidden();
  await assertNoHorizontalOverflow(page);
});
