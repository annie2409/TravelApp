import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  installMockedSession,
  installOfflineAppShell,
} from './helpers/mobileAuth';

test.describe('Appearance settings (System / Light / Dark) & Dark Mode tokens', () => {
  test('follows OS dark scheme in System mode, switches to Light/Dark, and persists across reload and screens', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await installOfflineAppShell(page, baseURL);
    const screenshotDir = process.env.DARK_MODE_SCREENSHOT_DIR;

    // 1. OS dark mode with default System preference -> boots straight into dark mode without flash
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/login');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(17, 26, 24)'); // #111A18

    // 2. Explicitly choose Light on /login -> overrides OS dark mode and persists across reload
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'Light' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'light');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(240, 238, 234)'); // #F0EEEA

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // 3. Authenticated Trip Workspace in Light Mode -> then switch to Dark Mode
    await installMockedSession(page, baseURL);
    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Senso-ji Temple' })).toBeVisible();
    if (screenshotDir) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${screenshotDir}/web-trip-light.png` });
    }

    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const heading = Array.from(document.querySelectorAll('h4')).find((el) =>
            el.textContent?.includes('Senso-ji Temple')
          );
          const card = heading?.closest('[draggable="true"]');
          return card ? getComputedStyle(card).backgroundColor : null;
        })
      )
      .toBe('rgb(24, 36, 33)'); // #182421 after CSS transition settles
    if (screenshotDir) {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${screenshotDir}/web-trip-dark.png` });
    }

    // 4. Verify Dashboard card surface + ProfileModal segmented Appearance selector
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Your Trips' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const el = document.querySelector('.card');
          return el ? getComputedStyle(el).backgroundColor : null;
        })
      )
      .toBe('rgb(24, 36, 33)'); // #182421

    await page.getByRole('button', { name: 'Mobile Layout' }).click();
    const group = page.getByRole('radiogroup', { name: 'Appearance' });
    await expect(group.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    if (screenshotDir) {
      await page.waitForTimeout(400); // allow 300ms animate-slide-up modal entry animation to finish
      await page.screenshot({ path: `${screenshotDir}/web-appearance-selector.png` });
    }
    await page.getByRole('button', { name: 'Close' }).first().click();

    // 5. Navigate to Saved Places in Dark Mode and verify dark surface tokens
    await page.goto('/places');
    await expect(page.getByRole('heading', { name: 'My Saved Places' })).toBeVisible();
    await expect(page.getByText('Tsukiji Outer Market')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    if (screenshotDir) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${screenshotDir}/web-places-dark.png` });
    }
  });
});
