import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, FIXTURE_TRIP_ID, FIXTURE_USER_ID, installMockedSession } from './helpers/mobileAuth';

for (const width of [390, 1280]) {
  test('save a map link to the trip and personal library at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await installMockedSession(page, baseURL);
    const place = { id: 'pin', name: 'Harbor Museum', userId: FIXTURE_USER_ID, notes: [], tags: [],
      updatedAt: '2026-01-01T00:00:00Z', createdAt: '2026-01-01T00:00:00Z' };
    let saved = false;
    const writes: unknown[] = [];
    await page.route('**/api/places/resolve**', route => route.fulfill({ json: { ...place, address: 'Tokyo' } }));
    await page.route('**/rest/v1/rpc/save_place', route => {
      saved = true;
      return route.fulfill({ json: place.id });
    });
    await page.route('**/rest/v1/places?**', route => route.fulfill({
      json: new URL(route.request().url()).searchParams.has('id') ? place : saved ? [place] : [],
    }));
    await page.route('**/rest/v1/place_list_items**', route => {
      if (route.request().method() === 'POST') writes.push(route.request().postDataJSON());
      return route.fulfill({ json: [] });
    });
    await page.goto('/trip/' + FIXTURE_TRIP_ID);
    await page.getByRole('navigation', { name: 'Trip planning' }).getByText('Saved').click();
    await page.getByRole('button', { name: 'Import from Google Maps' }).click();
    await page.getByLabel(/Place or public My Maps URL/).fill('https://www.google.com/maps/place/Harbor+Museum');
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Save to trip' }).click();
    await expect(page.getByRole('button', { name: 'Plan Harbor Museum' })).toBeVisible();
    expect(writes).toEqual([[{ placeId: place.id, listId: 'trip:' + JSON.stringify([FIXTURE_USER_ID, FIXTURE_TRIP_ID]) }]]);
    await page.goto('/places');
    await expect(page.getByText('Harbor Museum')).toBeVisible();
  });
}
