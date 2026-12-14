import { test, expect } from '@playwright/test';
import { FIXTURE_TRIP_ID, FIXTURE_USER_ID, installMockedSession } from './helpers/mobileAuth';

// The itinerary must retain same-day manual order after a reload, including filtered-out activities.
test('reorders timed and all-day activities without changing other days', async ({ page, baseURL }) => {
  const rows = [
    { id: 'temple', title: 'Senso-ji Temple', category: 'Attraction', dayIndex: 0, order: 0, startTime: '09:00', endTime: '11:00' },
    { id: 'ramen', title: 'Ichiran Ramen', category: 'Food', dayIndex: 0, order: 1, startTime: '12:00', endTime: '13:00' },
    { id: 'museum', title: 'Tokyo National Museum', category: 'Attraction', dayIndex: 0, order: 2, startTime: null, endTime: null },
    { id: 'park', title: 'Ueno Park', category: 'Attraction', dayIndex: 1, order: 0, startTime: null, endTime: null },
    { id: 'garden', title: 'Rikugien Garden', category: 'Attraction', dayIndex: 1, order: 1, startTime: null, endTime: null },
  ].map(row => ({ ...row, tripId: FIXTURE_TRIP_ID, createdById: FIXTURE_USER_ID, status: 'Planned', date: '2026-04-01' }));
  const writes: unknown[] = [];
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, ws => ws.close());
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/rest/v1/itinerary_items' && request.method() === 'GET') return route.fulfill({ json: rows });
    if (url.pathname === '/rest/v1/rpc/reorder_itinerary' && request.method() === 'POST') {
      const updates: { id: string; order: number; dayIndex: number }[] = request.postDataJSON().items;
      writes.push(updates);
      for (const update of updates) {
        const row = rows.find(item => item.id === update.id);
        if (row) Object.assign(row, update);
      }
      return route.fulfill({ json: null });
    }
    return route.fallback();
  });
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  const day = (number: number) => page.getByText(`Day ${number}`, { exact: true }).locator('xpath=ancestor::div[contains(@class,"overflow-hidden")][1]');
  const titles = (number: number) => day(number).locator('[draggable="true"] h4');
  const card = (name: string) => page.locator('[draggable="true"]').filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expect(titles(1)).toHaveText(['Senso-ji Temple', 'Ichiran Ramen', 'Tokyo National Museum']);
  await card('Ichiran Ramen').dragTo(card('Senso-ji Temple'), { sourcePosition: { x: 38, y: 8 }, targetPosition: { x: 38, y: 8 } });
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Senso-ji Temple', 'Tokyo National Museum']);
  await expect.poll(() => writes.length).toBe(1);
  await page.reload();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Senso-ji Temple', 'Tokyo National Museum']);
  await expect(titles(2)).toHaveText(['Ueno Park', 'Rikugien Garden']);
  await page.getByRole('button', { name: 'Attraction', exact: true }).click();
  await card('Tokyo National Museum').dragTo(card('Senso-ji Temple'), { sourcePosition: { x: 38, y: 8 }, targetPosition: { x: 38, y: 8 } });
  await expect.poll(() => writes.length).toBe(2);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Tokyo National Museum', 'Senso-ji Temple']);
  await day(2).scrollIntoViewIfNeeded();
  await card('Rikugien Garden').dragTo(card('Ueno Park'), { sourcePosition: { x: 38, y: 8 }, targetPosition: { x: 38, y: 8 } });
  await expect.poll(() => writes.length).toBe(3);
  await page.reload();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Tokyo National Museum', 'Senso-ji Temple']);
  await expect(titles(2)).toHaveText(['Rikugien Garden', 'Ueno Park']);
  expect(rows.find(row => row.id === 'ramen')?.startTime).toBe('12:00');
  expect(rows.find(row => row.id === 'temple')?.startTime).toBe('09:00');
});
