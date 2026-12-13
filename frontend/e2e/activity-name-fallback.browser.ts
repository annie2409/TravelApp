import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

const autocompleteResults = [
  {
    id: 'osm:W:202',
    name: 'Kiyomizu-dera',
    address: '1-294 Kiyomizu, Higashiyama Ward, Kyoto, Japan',
    lat: 34.9948561,
    lng: 135.7850463,
    placeId: 'ChIJB_kiyomizu',
    source: 'osm',
  },
];

test('Add Activity defaults blank Activity Name to location name and blocks when both are empty', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installMockedSession(page, baseURL);

  const createdPayloads: Array<Record<string, unknown>> = [];

  await page.route('**/api/places/autocomplete**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: autocompleteResults, source: 'osm' }),
    })
  );

  await page.route('**/api/places/resolve', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ place: null }),
    })
  );

  await page.route('**/rest/v1/itinerary_items**', async (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      const payload = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      createdPayloads.push(payload);
    }
    await route.fallback();
  });

  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();

  // 1. Both Activity Name and Location empty -> blocks submission with clear feedback
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await expect(page.getByText(/optional with location/i)).toHaveCount(0);
  const titleInput = page.getByLabel('Activity Name');
  const locationInput = page.getByRole('combobox', { name: 'Location' });
  await expect(titleInput).toHaveValue('');
  await expect(locationInput).toHaveValue('');

  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    'Enter an activity name or a location.'
  );
  expect(createdPayloads).toHaveLength(0);

  // 2. Manual location entered while Activity Name stays empty -> creates activity titled with primary location name
  await locationInput.fill('Nishiki Market, Nakagyo Ward, Kyoto');
  await expect(titleInput).toHaveValue('');
  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Add Activity' })).toHaveCount(0);
  expect(createdPayloads).toHaveLength(1);
  expect(createdPayloads[0].title).toBe('Nishiki Market');
  expect(createdPayloads[0].location).toBe('Nishiki Market, Nakagyo Ward, Kyoto');
  await expect(
    page.getByRole('heading', { name: 'Nishiki Market', exact: true })
  ).toBeVisible();

  // 3. Selecting an autocomplete suggestion and clearing Activity Name -> creates activity titled with structured place name
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  const locationInput2 = page.getByRole('combobox', { name: 'Location' });
  await locationInput2.fill('Kiyomizu');
  await page
    .getByRole('button', {
      name: autocompleteResults[0].address,
      exact: true,
    })
    .click();

  const titleInput2 = page.getByLabel('Activity Name');
  await titleInput2.fill('');
  await expect(titleInput2).toHaveValue('');

  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add Activity' })).toHaveCount(0);
  expect(createdPayloads).toHaveLength(2);
  expect(createdPayloads[1].title).toBe('Kiyomizu-dera');
  expect(createdPayloads[1].location).toBe(autocompleteResults[0].address);
  await expect(
    page.getByRole('heading', { name: 'Kiyomizu-dera', exact: true })
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
});
