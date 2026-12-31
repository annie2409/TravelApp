import fs from 'fs';
import path from 'path';
import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

test.describe('Export to Google Maps flow', () => {
  test('exports multi-stop and per-day Google Maps links and valid KML through Export', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await installMockedSession(page, baseURL);

    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await expect(
      page.getByRole('heading', { name: 'Trip Itinerary' })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Senso-ji Temple' })).toBeVisible();

    // Calendar and Maps share a single Export button.
    await expect(page.getByRole('button', { name: /Export \.ics/i })).toHaveCount(
      0
    );
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const exportButton = page.getByRole('button', {
      name: 'Export to Google Maps',
    });
    await expect(exportButton).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await exportButton.click();

    await expect(
      page.getByRole('heading', { name: 'Export to Google Maps' })
    ).toBeVisible();

    const primaryRouteLink = page.getByTestId('gmaps-open-route-primary');
    await expect(primaryRouteLink).toBeVisible();
    const routeHref = await primaryRouteLink.getAttribute('href');
    expect(routeHref).toBeTruthy();
    const parsedRoute = new URL(routeHref!);
    expect(`${parsedRoute.origin}${parsedRoute.pathname}`).toBe(
      'https://www.google.com/maps/dir/'
    );
    expect(parsedRoute.searchParams.get('api')).toBe('1');
    expect(parsedRoute.searchParams.get('origin')).toBe('35.7148,139.7967');
    expect(parsedRoute.searchParams.get('waypoints')).toBe('35.6595,139.7004');
    expect(parsedRoute.searchParams.get('destination')).toBe('35.649,139.79');

    // Per-day route links (Day 1 has 2 stops -> dir/, Day 2 has 1 stop -> search/)
    const day1Href = await page
      .getByRole('link', { name: /Open Day 1/i })
      .getAttribute('href');
    const day2Href = await page
      .getByRole('link', { name: /Open Day 2/i })
      .getAttribute('href');
    expect(day1Href).toContain('https://www.google.com/maps/dir/?api=1');
    expect(day2Href).toContain('https://www.google.com/maps/search/?api=1');

    // Download Google My Maps (.kml) and inspect contents
    const downloadPromise = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Download for Google My Maps (.kml)' })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.kml$/);
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();
    const kmlContent = fs.readFileSync(downloadedPath!, 'utf8');
    expect(kmlContent).toContain('<kml xmlns="http://www.opengis.net/kml/2.2">');
    expect(kmlContent).toContain('Day 1');
    expect(kmlContent).toContain('Day 2');
    expect(kmlContent).toContain('09:00 · Senso-ji Temple');
    expect(kmlContent).toContain('<coordinates>139.7967,35.7148,0</coordinates>');

    await expect(page.getByRole('status')).toContainText('Downloaded');

    const screenshotPath = process.env.GMAPS_EXPORT_SCREENSHOT_PATH;
    if (screenshotPath) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
      await page.waitForTimeout(350);
      await page.screenshot({ path: screenshotPath });
    }

    // Also verify crisp rendering in Dark Mode
    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await exportButton.click();
    await expect(primaryRouteLink).toBeVisible();
  });
});
