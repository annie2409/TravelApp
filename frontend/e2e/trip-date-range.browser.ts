import { expect, test } from '@playwright/test';
import { FIXTURE_TRIP_ID, FIXTURE_USER_ID, installMockedSession, assertNoHorizontalOverflow } from './helpers/mobileAuth';

test('edit the trip date range and add only within it on a phone-sized web view', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, ws => ws.close());
  const profile = { id: FIXTURE_USER_ID, name: 'Date Planner', email: 'planner@example.test' };
  const trip = {
    id: FIXTURE_TRIP_ID, name: 'Date range test', startDate: '2026-12-10', endDate: '2026-12-12', destination: 'Tokyo',
    ownerId: FIXTURE_USER_ID, owner: profile, members: [{ id: 'member', userId: FIXTURE_USER_ID, role: 'OWNER', user: profile }],
    itineraryItems: [{ count: 1 }], messages: [{ count: 0 }],
  };
  const rows = [{ id: 'museum', tripId: FIXTURE_TRIP_ID, createdById: FIXTURE_USER_ID, createdBy: profile, title: 'Museum', dayIndex: 2, order: 0, date: '2026-12-12', category: 'Attraction', startTime: '10:00', status: 'Planned' }];
  const tripWrites: unknown[] = [];
  const activityWrites: unknown[] = [];
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/rest/v1/trips') {
      if (request.method() === 'PATCH') {
        const change = request.postDataJSON();
        tripWrites.push(change);
        Object.assign(trip, change);
        rows[0].date = '2027-01-22';
      }
      return route.fulfill({ json: trip });
    }
    if (url.pathname === '/rest/v1/itinerary_items') {
      if (request.method() === 'POST') {
        const change = request.postDataJSON();
        activityWrites.push(change);
        const row = { ...change, id: 'new-stop', createdBy: profile };
        rows.push(row);
        return route.fulfill({ json: row });
      }
      return route.fulfill({ json: rows });
    }
    return route.fallback();
  });
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();
  await page.getByRole('button', { name: 'Trip settings' }).click();
  await page.getByRole('button', { name: 'Edit trip dates' }).click();
  await expect(page.getByRole('heading', { name: 'Edit trip dates' })).toBeVisible();
  await page.getByLabel('Start date').fill('2027-01-20');
  await expect(page.getByLabel('End date')).toHaveValue('2027-01-22');
  await page.getByLabel('End date').fill('2027-01-21');
  await expect(page.locator('form').getByRole('alert')).toContainText('outside the new trip');
  await expect(page.getByRole('button', { name: 'Save dates' })).toBeDisabled();
  await page.getByLabel('End date').fill('2027-01-22');
  await page.getByRole('button', { name: 'Save dates' }).click();
  await expect.poll(() => tripWrites).toEqual([{ startDate: '2027-01-20', endDate: '2027-01-22' }]);
  await expect(page.getByRole('heading', { name: 'Edit trip dates' })).toHaveCount(0);
  await expect(page.getByText('Day 4', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '+ Add Activity' }).click();
  const date = page.getByLabel('Date', { exact: true });
  await expect(date).toHaveAttribute('min', '2027-01-20');
  await expect(date).toHaveAttribute('max', '2027-01-22');
  await page.getByLabel('Activity Name').fill('New stop');
  await date.fill('2027-01-23');
  expect(await date.evaluate((input: HTMLInputElement) => input.validity.rangeOverflow)).toBe(true);
  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
  expect(activityWrites).toHaveLength(0);
  await date.fill('2027-01-22');
  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
  await expect.poll(() => activityWrites).toEqual([expect.objectContaining({ date: '2027-01-22', dayIndex: 2 })]);
  await expect(page.getByRole('heading', { name: 'New stop', exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});
