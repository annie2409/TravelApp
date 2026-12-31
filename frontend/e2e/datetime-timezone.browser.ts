import fs from 'fs';
import path from 'path';
import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

test.describe('Activity timezone resolution, manual override, and Google Calendar export', () => {
  test('resolves Tokyo location timezone, supports manual override + reset, and exports accurate Google Calendar URLs', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await installMockedSession(page, baseURL);

    // Mock autocomplete endpoint for deterministic offline location selection
    await page.route('**/api/places/autocomplete**', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              id: 'osm:shibuya-sky',
              name: 'Shibuya Sky',
              address: 'Shibuya Scramble Square, Shibuya, Tokyo, Japan',
              lat: 35.6585,
              lng: 139.7022,
              placeId: 'ChIJshibuyasky',
              source: 'osm',
            },
          ],
          source: 'osm',
        }),
      });
    });

    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await expect(
      page.getByRole('heading', { name: 'Trip Itinerary' })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Senso-ji Temple' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 1. Verify existing Tokyo activity card renders Google Calendar export link with ctz=Asia/Tokyo & wall-clock dates
    const gcalLink = page.getByTestId('gcal-export-item-1');
    await expect(gcalLink).toBeVisible();
    const gcalHref = await gcalLink.getAttribute('href');
    expect(gcalHref).toBeTruthy();
    const parsedGcal = new URL(gcalHref!);
    expect(`${parsedGcal.origin}${parsedGcal.pathname}`).toBe(
      'https://calendar.google.com/calendar/render'
    );
    expect(parsedGcal.searchParams.get('action')).toBe('TEMPLATE');
    expect(parsedGcal.searchParams.get('ctz')).toBe('Asia/Tokyo');
    expect(parsedGcal.searchParams.get('dates')).toBe(
      '20260401T090000/20260401T110000'
    );

    const listScreenshot = process.env.WEB_GCAL_SCREENSHOT_PATH;
    if (listScreenshot) {
      fs.mkdirSync(path.dirname(listScreenshot), { recursive: true });
      await page.waitForTimeout(250);
      await page.screenshot({ path: listScreenshot });
    }

    // 2. Open Add Activity modal -> starts on Device default -> pick time -> pick Tokyo location -> switches to Asia/Tokyo preserving wall-clock time
    await page.getByRole('button', { name: '+ Add' }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Add Activity' })
    ).toBeVisible();
    await expect(page.getByTestId('activity-timezone-source')).toHaveText(
      'Device default'
    );

    await page.getByLabel('Start', { exact: true }).fill('09:30');
    await page.getByLabel('End', { exact: true }).fill('11:30');

    const locInput = page.getByRole('combobox', { name: 'Location' });
    await locInput.click();
    await locInput.fill('Shibuya Sky');
    await page
      .getByRole('button', {
        name: 'Shibuya Scramble Square, Shibuya, Tokyo, Japan',
      })
      .click();

    await expect(page.getByTestId('active-activity-timezone')).toContainText(
      'Asia/Tokyo'
    );
    await expect(page.getByTestId('activity-timezone-source')).toHaveText(
      'Location auto'
    );
    await expect(page.getByLabel('Start', { exact: true })).toHaveValue('09:30');
    await expect(page.getByLabel('End', { exact: true })).toHaveValue('11:30');

    const autoTzScreenshot = process.env.WEB_AUTO_TZ_SCREENSHOT_PATH;
    if (autoTzScreenshot) {
      fs.mkdirSync(path.dirname(autoTzScreenshot), { recursive: true });
      await page.waitForTimeout(200);
      await page.screenshot({ path: autoTzScreenshot });
    }

    // 3. Open Change timezone -> search & select Europe/London manual override
    await page
      .getByRole('button', { name: 'Change activity timezone' })
      .click();
    await page.getByLabel('Search IANA timezone').fill('London');
    await page.getByRole('option', { name: /Europe\/London/i }).click();

    await expect(page.getByTestId('active-activity-timezone')).toContainText(
      'Europe/London'
    );
    await expect(page.getByTestId('activity-timezone-source')).toHaveText(
      'Manual override'
    );

    const manualTzScreenshot = process.env.WEB_MANUAL_TZ_SCREENSHOT_PATH;
    if (manualTzScreenshot) {
      fs.mkdirSync(path.dirname(manualTzScreenshot), { recursive: true });
      await page.waitForTimeout(200);
      await page.screenshot({ path: manualTzScreenshot });
    }

    // 4. Reset back to automatic location timezone -> Asia/Tokyo
    await page
      .getByRole('button', { name: 'Reset timezone to automatic' })
      .click();
    await expect(page.getByTestId('active-activity-timezone')).toContainText(
      'Asia/Tokyo'
    );
    await expect(page.getByTestId('activity-timezone-source')).toHaveText(
      'Location auto'
    );
  });
});
