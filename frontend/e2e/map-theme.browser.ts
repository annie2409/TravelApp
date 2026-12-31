import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  MOBILE_VIEWPORT,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

test.describe('WanderSync 5-Layer Map Theme & Decluttered Chrome', () => {
  test('renders Light ("Warm Linen & Coastal Sage") and Dark ("Botanical Night Pine") map themes, day filters, and custom controls', async ({
    page,
    baseURL,
  }) => {
    const screenshotDir = process.env.MAP_THEME_SCREENSHOT_DIR;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await installMockedSession(page, baseURL);

    await page.goto(`/trip/${FIXTURE_TRIP_ID}?tab=map`);
    await expect(
      page.getByRole('heading', { name: 'Interactive Trip Map' })
    ).toBeVisible();
    await expect(page.getByText('Warm Linen & Coastal Sage')).toHaveCount(0);
    await expect(page.getByText(/\d+ (?:activity )?locations? mapped/i)).toHaveCount(0);

    const mapFrame = page.getByTestId('wandersync-map-frame');
    await expect(mapFrame).toHaveAttribute('data-map-scheme', 'light');
    await expect
      .poll(() =>
        mapFrame.evaluate((el) => getComputedStyle(el).backgroundColor)
      )
      .toBe('rgb(240, 238, 234)'); // #F0EEEA

    await expect(page.getByTestId('map-selected-stop-card')).toContainText(
      'Senso-ji Temple'
    );
    await expect(
      page.getByRole('button', { name: 'All Days', exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Fit trip to view' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();

    if (screenshotDir) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${screenshotDir}/web-map-light.png` });
    }

    // Switch live to Dark Mode ("Botanical Night Pine")
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'Dark' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByText('Botanical Night Pine')).toHaveCount(0);
    await expect(mapFrame).toHaveAttribute('data-map-scheme', 'dark');
    await expect
      .poll(() =>
        mapFrame.evaluate((el) => getComputedStyle(el).backgroundColor)
      )
      .toBe('rgb(17, 26, 24)'); // #111A18

    // Select Stop 2 to verify interactive pin & card updates
    await page
      .getByRole('button', { name: 'Select stop 2: Ichiran Ramen' })
      .click();
    await expect(page.getByTestId('map-selected-stop-card')).toContainText(
      'Ichiran Ramen'
    );

    if (screenshotDir) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${screenshotDir}/web-map-dark.png` });
    }

    // Filter by Day 2 and verify mobile responsive layout without overflow
    await page.getByRole('button', { name: 'Day 2', exact: true }).click();
    await expect(page.getByTestId('map-selected-stop-card')).toContainText(
      'TeamLab Planets'
    );
    await page.getByRole('button', { name: 'All Days', exact: true }).click();

    await page.setViewportSize(MOBILE_VIEWPORT);
    await assertNoHorizontalOverflow(page);
    if (screenshotDir) {
      await page.waitForTimeout(250);
      await page.screenshot({
        path: `${screenshotDir}/web-map-mobile-dark.png`,
      });
    }

    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await assertNoHorizontalOverflow(page);
    if (screenshotDir) {
      await page.waitForTimeout(250);
      await page.screenshot({
        path: `${screenshotDir}/web-map-mobile-light.png`,
      });
    }
  });
});
