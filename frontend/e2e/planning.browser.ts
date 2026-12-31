import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, FIXTURE_TRIP_ID, installMockedSession } from './helpers/mobileAuth';

for (const width of [390, 1280]) {
  test('group a library, compare days and plan a private save at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await installMockedSession(page, baseURL);
    const places = [
      { id: 'cafe', name: 'Kumo Coffee', address: 'Ginza, Tokyo', lat: 35.67, lng: 139.76 },
      { id: 'hotel', name: 'Tokyo Bay Hotel' },
      { id: 'garden', name: 'Imperial Gardens' },
    ].map((place) => ({ ...place, updatedAt: '2026-01-01T00:00:00Z', notes: [], tags: [] }));
    await page.route('**/rest/v1/places?**', (route) => route.fulfill({ json: places }));
    await page.route('**/rest/v1/place_list_items?**', (route) =>
      route.fulfill({ json: places.map(({ id }) => ({ placeId: id })) }));
    await page.goto('/places');
    await expect(page.getByRole('heading', { name: /Food & drink/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Stays/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Attractions/ })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Recent' }).click();
    await expect(page.getByRole('heading', { name: /Stays/ })).toHaveCount(0);
    await expect(page.getByText('Tokyo Bay Hotel')).toBeVisible();
    await page.goto('/trip/' + FIXTURE_TRIP_ID);
    await page.getByRole('button', { name: /^Day 2 / }).click();
    await expect(page.getByRole('heading', { name: 'Senso-ji Temple' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'TeamLab Planets' })).toBeVisible();
    await page.getByRole('button', { name: /^All days/ }).click();
    await expect(page.getByRole('heading', { name: 'Senso-ji Temple' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole('navigation', { name: 'Trip planning' }).getByText('Saved').click();
    await expect(page.getByRole('heading', { name: /Food & drink/ })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Plan Kumo Coffee' }).click();
    await expect(page.getByLabel('Activity Name')).toHaveValue('Kumo Coffee');
    const activityDate = page.locator('#add-activity-date');
    await expect(activityDate).toHaveAttribute('min', '2026-04-01');
    await expect(activityDate).toHaveAttribute('max', '2026-04-10');
    await activityDate.fill('2026-04-02');
    const request = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/itinerary_items'));
    await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
    expect((await request).postDataJSON()).toMatchObject({
      title: 'Kumo Coffee', dayIndex: 1, order: 1, lat: 35.67, lng: 139.76, category: 'Food', notes: '',
    });
    await expect(page.getByRole('heading', { name: 'Kumo Coffee' })).toBeVisible();
  });
}

for (const width of [320, 768, 1024, 1440]) {
  test('pick a saved place directly in Add Activity at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 800 });
    await installMockedSession(page, baseURL);
    if (width === 768) await page.emulateMedia({ colorScheme: 'dark' });
    const cafe = { id: 'cafe', name: 'Kumo Coffee', address: 'Ginza, Tokyo', lat: 35.67, lng: 139.76 };
    const hotel = { id: 'hotel', name: 'Tokyo Bay Hotel', address: 'Urayasu, Chiba', lat: 35.63, lng: 139.89 };
    await page.route('**/rest/v1/places?**', route => route.fulfill({ json: [cafe, hotel] }));
    await page.route('**/rest/v1/place_list_items?**', route => route.fulfill({ json: [{ placeId: 'cafe' }] }));
    await page.goto('/trip/' + FIXTURE_TRIP_ID);
    await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add Activity' });
    await dialog.getByLabel('Start', { exact: true }).fill('09:30');
    await dialog.getByRole('button', { name: 'Saved for this trip' }).click();
    await expect(dialog.getByText(cafe.name)).toBeVisible();
    await expect(dialog.getByText(hotel.name)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'My Places' }).click();
    await expect(dialog.getByText(hotel.name)).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const screenshotDir = process.env.PLANNING_SCREENSHOT_DIR;
    if (screenshotDir) await dialog.screenshot({ path: `${screenshotDir}/activity-${width}.png`, animations: 'disabled' });
    await dialog.getByRole('searchbox').fill('urayasu');
    await expect(dialog.getByText(cafe.name)).toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(dialog.getByLabel('Activity Name')).toHaveValue(hotel.name);
    await expect(dialog.getByRole('combobox', { name: 'Location' })).toHaveValue(hotel.address);
    await expect(dialog.getByLabel('Start', { exact: true })).toHaveValue('09:30');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: hotel.name })).toHaveCount(0);
  });
}
