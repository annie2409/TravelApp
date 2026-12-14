import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

const nishikiMarket = {
  id: 'osm:W:201',
  name: 'Nishiki Market',
  address: 'Nishikikoji-dori, Nakagyo Ward, Kyoto, Japan',
  lat: 35.005,
  lng: 135.7648,
  placeId: '',
  source: 'osm',
};
const kiyomizu = {
  id: 'osm:W:202',
  name: 'Kiyomizu-dera',
  address: '1-294 Kiyomizu, Higashiyama Ward, Kyoto, Japan',
  lat: 34.9948561,
  lng: 135.7850463,
  placeId: '',
  source: 'osm',
};

test('Add Activity saves once with suggestions open and falls back to the location name', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installMockedSession(page, baseURL);

  const createdPayloads: Array<Record<string, unknown>> = [];

  await page.route('**/api/places/autocomplete**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q') ?? '';
    const results = /^Nishiki/i.test(query)
      ? [nishikiMarket]
      : /^Kiyomizu/i.test(query) ? [kiyomizu] : [];
    return route.fulfill({ json: { results, source: 'osm' } });
  });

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

  // An open inline list must not move the submit button between press and release.
  await locationInput.fill('Nishiki Market, Nakagyo Ward, Kyoto');
  await expect(titleInput).toHaveValue('');
  const suggestions = page.getByRole('listbox', { name: 'Location suggestions' });
  await expect(suggestions).toBeVisible();
  const submit = page.getByRole('button', { name: 'Add Activity', exact: true });
  await submit.scrollIntoViewIfNeeded();
  const bounds = await submit.boundingBox();
  if (!bounds) throw new Error('Add Activity is not visible');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  // Let a premature dismissal render before releasing at the original point.
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await page.mouse.up();

  await expect(page.getByRole('heading', { name: 'Add Activity' })).toHaveCount(0);
  expect(createdPayloads).toHaveLength(1);
  expect(createdPayloads[0].title).toBe('Nishiki Market');
  expect(createdPayloads[0].location).toBe('Nishiki Market, Nakagyo Ward, Kyoto');
  await expect(
    page.getByRole('heading', { name: 'Nishiki Market', exact: true })
  ).toBeVisible();

  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await locationInput.fill('Kiyomizu');
  await expect(suggestions).toBeVisible();
  await titleInput.click();
  await expect(titleInput).toBeFocused();
  await expect(suggestions).toBeHidden();

  await locationInput.focus();
  await expect(suggestions).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(titleInput).toBeFocused();
  await expect(suggestions).toBeHidden();

  await locationInput.focus();
  await suggestions.getByRole('button', { name: kiyomizu.address, exact: true }).click();
  await titleInput.fill('');
  await expect(titleInput).toHaveValue('');

  await page.getByRole('button', { name: 'Add Activity', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add Activity' })).toHaveCount(0);
  expect(createdPayloads).toHaveLength(2);
  expect(createdPayloads[1].title).toBe('Kiyomizu-dera');
  expect(createdPayloads[1].location).toBe(kiyomizu.address);
  await expect(
    page.getByRole('heading', { name: 'Kiyomizu-dera', exact: true })
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
});
