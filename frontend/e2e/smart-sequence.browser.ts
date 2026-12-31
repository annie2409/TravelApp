import { expect, test } from '@playwright/test';
import { FIXTURE_TRIP_ID, assertNoHorizontalOverflow, installMockedSession } from './helpers/mobileAuth';

test('Smart sequence updates map numbers, persists across reloads and supports Undo', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL);
  await page.routeWebSocket(/.*/, socket => socket.close());
  const rows = [
    { id: 'a', title: 'Park', order: 0, lat: 35.68, lng: 139.7 },
    { id: 'b', title: 'Bakery', order: 1, lat: 35.68, lng: 139.75, placeId: 'bakery' },
  ].map(row => ({ ...row, tripId: FIXTURE_TRIP_ID, dayIndex: 0, date: '2026-04-01', category: 'Attraction' }));
  const writes: unknown[] = [];
  await page.route('**/rest/v1/itinerary_items?*', route => route.fulfill({ json: rows }));
  await page.route('**/rest/v1/places?*', route => route.fulfill({ json: [{
    id: 'bakery', openingHours: [{ weekday: 'wed', open: '09:00', close: '10:00' }],
  }] }));
  await page.route('**/rest/v1/rpc/reorder_itinerary', route => {
    const items = route.request().postDataJSON().items;
    writes.push(items);
    for (const update of items) {
      const row = rows.find(item => item.id === update.id);
      if (row) Object.assign(row, update);
    }
    return route.fulfill({ json: null });
  });

  await page.goto(`/trip/${FIXTURE_TRIP_ID}?tab=map`);
  const smart = page.getByRole('button', { name: 'Smart sequence' });
  const pin = (name: string) => page.getByRole('button', { name: 'Select stop 1: ' + name });
  await expect(pin('Park')).toBeVisible();
  await smart.focus();
  await page.keyboard.press('Enter');
  await expect(pin('Bakery')).toBeVisible();
  expect(writes).toEqual([[{ id: 'b', order: 0, dayIndex: 0 }, { id: 'a', order: 1, dayIndex: 0 }]]);
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    await assertNoHorizontalOverflow(page);
    await expect(smart).toBeVisible();
  }
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(pin('Park')).toBeVisible();
  await smart.click();
  await expect(pin('Bakery')).toBeVisible();
  await page.reload();
  await expect(pin('Bakery')).toBeVisible();
});
