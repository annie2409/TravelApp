import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, FIXTURE_TRIP_ID, installMockedSession } from './helpers/mobileAuth';

for (const width of [390, 1440]) {
  test('calendar dates, agenda and filters stay together at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await installMockedSession(page, baseURL);
    const lookups: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/api/places/hours')) lookups.push(request.url());
    });
    await page.goto('/trip/' + FIXTURE_TRIP_ID);
    const agenda = page.getByRole('region', { name: 'Daily agenda' });
    const grid = page.locator('.fc-theme');
    const days = page.getByRole('group', { name: 'Itinerary days' });
    await expect(grid.locator('.fc-event-title').filter({ hasText: 'Senso-ji Temple' })).toBeVisible();
    await expect(agenda.getByLabel('Transport from Senso-ji Temple to Ichiran Ramen')).toBeEnabled();
    await expect(agenda.getByRole('button', { name: 'Plan day route' })).toBeEnabled();
    await expect(page.getByRole('button', { name: /^(List|Calendar) view$/ })).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    const screenshotDir = process.env.PLANNING_SCREENSHOT_DIR;
    if (screenshotDir) await page.screenshot({ path: `${screenshotDir}/calendar-${width}.png`, animations: 'disabled' });

    await grid.locator('.fc-timeGridDay-button').click();
    await days.getByRole('button', { name: 'Day 2 (1)' }).click();
    await expect(grid.locator('.fc-event-title')).toHaveText('TeamLab Planets');
    await expect(agenda.getByRole('heading', { name: 'TeamLab Planets' })).toBeVisible();
    await expect(agenda.getByLabel(/^Transport from/)).toHaveCount(0);
    await grid.locator('.fc-prev-button').click();
    await expect(days.getByRole('button', { name: 'Day 1 (2)' })).toHaveAttribute('aria-pressed', 'true');
    await expect(agenda.getByLabel(/^Transport from/)).toHaveCount(1);

    if (width < 1024) await page.getByLabel('Filter activities by category').selectOption('Food');
    else await page.getByRole('button', { name: 'Food', exact: true }).click();
    await expect(grid.locator('.fc-event-title')).toHaveText('Ichiran Ramen');
    await expect(agenda.getByRole('heading', { name: 'Ichiran Ramen' })).toBeVisible();
    await expect(agenda.getByLabel(/^Transport from/)).toHaveCount(0);
    await days.getByRole('button', { name: 'Day 3 (0)' }).click();
    await page.getByRole('button', { name: '+ Add Activity' }).click();
    await expect(page.locator('#add-activity-date')).toHaveValue('2026-04-03');
    expect(lookups).toEqual([]);
  });
}
