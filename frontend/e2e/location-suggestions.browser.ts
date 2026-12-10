import { expect, test } from '@playwright/test';
import {
  installMockedSession,
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
} from './helpers/mobileAuth';

const address = 'Da Nang, Vietnam';
const features = [
  {
    geometry: { coordinates: [108.224, 16.0685] },
    properties: {
      name: 'Da Nang',
      country: 'Vietnam',
      osm_id: 1,
      osm_type: 'R',
    },
  },
];

for (const viewport of [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`location suggestions in trip, activity, suggestion and saved-place forms at ${viewport.width}px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(viewport);
    await installMockedSession(page, baseURL);
    await page.route('https://photon.komoot.io/**', (route) =>
      route.fulfill({ json: { features } }),
    );
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'New Trip', exact: true }).click();
    const destination = page.getByRole('combobox', { name: 'Destination' });
    await destination.fill('Da Nang');
    await expect(
      page.getByRole('button', { name: address, exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `/private/tmp/wandersync-location-dropdown-${viewport.width}.png`,
    });
    await page.getByRole('button', { name: address, exact: true }).click();
    await expect(destination).toHaveValue(address);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: `/private/tmp/wandersync-location-${viewport.width}.png`,
    });
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await page
      .getByRole('button', { name: '+ Add Activity', exact: true })
      .click();
    const location = page.getByRole('combobox', { name: 'Location' });
    await location.fill('Da Nang');
    await page.getByRole('button', { name: address, exact: true }).click();
    await expect(location).toHaveValue(address);
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.getByLabel('Suggest', { exact: true }).click();
    await page
      .getByRole('button', { name: 'Suggest Place', exact: true })
      .click();
    await page.getByRole('combobox', { name: 'Location' }).fill('Da Nang');
    await page.getByRole('button', { name: address, exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Location' })).toHaveValue(
      address,
    );
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.goto('/places');
    await page.getByRole('button', { name: 'Add place', exact: true }).click();
    await page.getByRole('button', { name: /manual/i }).click();
    await page.getByRole('combobox', { name: 'Address' }).fill('Da Nang');
    await page.getByRole('button', { name: address, exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Address' })).toHaveValue(
      address,
    );
    await assertNoHorizontalOverflow(page);
  });
}
