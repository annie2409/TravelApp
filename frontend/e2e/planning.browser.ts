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
    await expect(page.getByText('Senso-ji Temple')).toHaveCount(0);
    await expect(page.getByText('TeamLab Planets')).toBeVisible();
    await page.getByRole('button', { name: /^All days/ }).click();
    await expect(page.getByText('Senso-ji Temple')).toBeVisible();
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
