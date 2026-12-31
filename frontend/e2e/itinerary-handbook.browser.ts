import { test, expect } from '@playwright/test';
import { installMockedSession, FIXTURE_TRIP_ID } from './helpers/mobileAuth';

test('prints the whole itinerary as a self-contained day-by-day handbook', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL!);
  await page.routeWebSocket(/.*/, socket => socket.close());
  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  // Capture the print target without opening the host operating system dialog.
  await page.evaluate(() => {
    document.addEventListener('load', event => {
      const frame = event.target;
      if (!(frame instanceof HTMLIFrameElement) || frame.title !== 'Trip handbook') return;
      const target = frame.contentWindow!;
      target.print = () => {
        document.body.dataset.handbook = target.document.body.innerText;
        target.dispatchEvent(new Event('afterprint'));
      };
    }, true);
  });
  await page.getByRole('button', { name: 'Print trip handbook' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-handbook', /Day 1[\s\S]*Senso-ji Temple[\s\S]*Driving[\s\S]*Day 2[\s\S]*TeamLab/);
  await expect(page.locator('iframe[title="Trip handbook"]')).toHaveCount(0);
});
