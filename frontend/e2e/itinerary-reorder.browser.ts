import { test, expect } from '@playwright/test';
import { FIXTURE_TRIP_ID, FIXTURE_USER_ID, installMockedSession } from './helpers/mobileAuth';

type ReorderUpdate = { id: string; order: number; dayIndex: number };

// The itinerary must retain same-day manual order after a reload, including filtered-out activities.
test('reorders timed and all-day activities without changing other days', async ({ page, baseURL }) => {
  const rows = [
    { id: 'temple', title: 'Senso-ji Temple', category: 'Attraction', dayIndex: 0, order: 0, startTime: '09:00', endTime: '11:00' },
    { id: 'ramen', title: 'Ichiran Ramen', category: 'Food', dayIndex: 0, order: 1, startTime: '12:00', endTime: '13:00' },
    { id: 'museum', title: 'Tokyo National Museum', category: 'Attraction', dayIndex: 0, order: 2, startTime: null, endTime: null },
    { id: 'park', title: 'Ueno Park', category: 'Attraction', dayIndex: 1, order: 0, startTime: null, endTime: null },
    { id: 'garden', title: 'Rikugien Garden', category: 'Attraction', dayIndex: 1, order: 1, startTime: null, endTime: null },
  ].map(row => ({ ...row, tripId: FIXTURE_TRIP_ID, createdById: FIXTURE_USER_ID, status: 'Planned', date: '2026-04-01' }));
  const writes: ReorderUpdate[][] = [];
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, ws => ws.close());
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/rest/v1/itinerary_items' && request.method() === 'GET') return route.fulfill({ json: rows });
    if (url.pathname === '/rest/v1/rpc/reorder_itinerary' && request.method() === 'POST') {
      const updates: ReorderUpdate[] = request.postDataJSON().items;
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
  const day = (number: number) => page.getByRole('region', { name: 'Daily agenda' }).getByText(`Day ${number}`, { exact: true }).locator('xpath=ancestor::div[contains(@class,"overflow-hidden")][1]');
  const titles = (number: number) => day(number).locator('[draggable="true"] h4');
  const card = (name: string) => page.locator('[draggable="true"]').filter({ has: page.getByRole('heading', { name, exact: true }) });
  const dragPoint = (name: string) => card(name).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const point = { x: rect.left + 38, y: rect.top + 8 };
    return element.contains(document.elementFromPoint(point.x, point.y)) ? point : null;
  });
  const dragBefore = async (dayNumber: number, source: string, target: string) => {
    // Locator drag autoscroll can move the source after mouse-down when sticky tabs cover the target.
    await day(dayNumber).evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const from = await dragPoint(source);
    const to = await dragPoint(target);
    if (!from || !to) throw new Error(`Drag points must be visible: ${source} → ${target}`);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    // Cross the drag threshold inside the source, then send a second move over the target for dragover.
    await page.mouse.move(from.x + 12, from.y);
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.move(to.x, to.y);
    await page.mouse.up();
  };
  await expect(titles(1)).toHaveText(['Senso-ji Temple', 'Ichiran Ramen', 'Tokyo National Museum']);
  await dragBefore(1, 'Ichiran Ramen', 'Senso-ji Temple');
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Senso-ji Temple', 'Tokyo National Museum']);
  await expect.poll(() => writes.length).toBe(1);
  await page.reload();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Senso-ji Temple', 'Tokyo National Museum']);
  await expect(titles(2)).toHaveText(['Ueno Park', 'Rikugien Garden']);
  await page.getByRole('button', { name: 'Attraction', exact: true }).click();
  await expect(titles(1)).toHaveText(['Senso-ji Temple', 'Tokyo National Museum']);
  await dragBefore(1, 'Tokyo National Museum', 'Senso-ji Temple');
  await expect.poll(() => writes.slice(1)).toEqual([[
    { id: 'ramen', order: 0, dayIndex: 0 },
    { id: 'museum', order: 1, dayIndex: 0 },
    { id: 'temple', order: 2, dayIndex: 0 },
  ]]);
  await expect(titles(1)).toHaveText(['Tokyo National Museum', 'Senso-ji Temple']);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Tokyo National Museum', 'Senso-ji Temple']);
  await dragBefore(2, 'Rikugien Garden', 'Ueno Park');
  await expect.poll(() => writes.length).toBe(3);
  await page.reload();
  await expect(titles(1)).toHaveText(['Ichiran Ramen', 'Tokyo National Museum', 'Senso-ji Temple']);
  await expect(titles(2)).toHaveText(['Rikugien Garden', 'Ueno Park']);
  expect(rows.find(row => row.id === 'ramen')?.startTime).toBe('12:00');
  expect(rows.find(row => row.id === 'temple')?.startTime).toBe('09:00');
});
