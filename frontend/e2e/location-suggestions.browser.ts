import { expect, test } from '@playwright/test';
import {
  FIXTURE_TRIP_ID,
  assertNoHorizontalOverflow,
  installMockedSession,
} from './helpers/mobileAuth';

const mockResults = [
  {
    id: 'osm:W:101',
    name: 'Sydney Opera House',
    address: 'Sydney Opera House, Bennelong Point, Sydney, Australia',
    lat: -33.8567844,
    lng: 151.2152967,
    placeId: '',
    source: 'osm',
  },
  {
    id: 'osm:W:102',
    name: 'Sydney Harbour Bridge',
    address: 'Sydney Harbour Bridge, Sydney, New South Wales, Australia',
    lat: -33.8523063,
    lng: 151.2107871,
    placeId: '',
    source: 'osm',
  },
];

const resolvedMapsLinkPlace = {
  id: 'gpid:ChIJ3S-JXmauEmsRUcIaWtf4MzE',
  name: 'Sydney Opera House',
  address: 'Sydney Opera House, Bennelong Point, Sydney, Australia',
  lat: -33.8567844,
  lng: 151.2152967,
  placeId: 'ChIJ3S-JXmauEmsRUcIaWtf4MzE',
  source: 'google',
};

test.describe.configure({ mode: 'parallel' });

for (const viewport of [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`autocomplete suggestions & Google Maps link auto-fill across trip, activity, suggestion, and places forms (${viewport.width}px)`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(viewport);
    await installMockedSession(page, baseURL);

    await page.route('**/api/places/autocomplete**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ results: mockResults, source: 'osm' }),
      })
    );
    await page.route('**/api/places/resolve', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ place: resolvedMapsLinkPlace }),
      })
    );

    const screenshotDir = process.env.LOCATION_SCREENSHOT_DIR;

    // 1. New Trip Destination autocomplete
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'New Trip', exact: true }).click();
    const destInput = page.getByRole('combobox', { name: 'Destination' });
    await destInput.fill('Sydney Opera');
    const firstSuggestion = page.getByRole('button', {
      name: mockResults[0].address,
      exact: true,
    });
    await expect(firstSuggestion).toBeVisible();
    if (screenshotDir && viewport.width === 1280) {
      await page.screenshot({
        path: `${screenshotDir}/web-new-trip-suggestions.png`,
      });
    }
    await firstSuggestion.click();
    await expect(destInput).toHaveValue(mockResults[0].address);
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 2. New Activity Location autocomplete + Google Maps short-link auto-fill
    await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
    await page
      .getByRole('button', { name: '+ Add Activity', exact: true })
      .click();

    // Ensure no raw coordinate or Place ID fields are shown
    await expect(page.getByText('Latitude')).toHaveCount(0);
    await expect(page.getByText('Longitude')).toHaveCount(0);
    await expect(page.getByText('Google Place ID')).toHaveCount(0);

    const activityLoc = page.getByRole('combobox', { name: 'Location' });
    await activityLoc.fill('Sydney');
    await expect(
      page.getByRole('button', { name: mockResults[0].address, exact: true })
    ).toBeVisible();
    if (screenshotDir && viewport.width === 1280) {
      await page.screenshot({
        path: `${screenshotDir}/web-add-activity-suggestions.png`,
      });
    }

    // Paste shortened Google Maps link -> auto-fills Title & human-readable Location
    await activityLoc.fill('https://maps.app.goo.gl/sydneyOperaShort');
    await expect(activityLoc).toHaveValue(resolvedMapsLinkPlace.address);
    await expect(
      page.getByPlaceholder('e.g. Visit Eiffel Tower')
    ).toHaveValue(resolvedMapsLinkPlace.name);
    await expect(
      page.getByText('Location imported from Google Maps.')
    ).toBeVisible();
    if (screenshotDir && viewport.width === 1280) {
      await page.screenshot({
        path: `${screenshotDir}/web-maps-link-autofill.png`,
      });
    }
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 3. Suggest a Place
    await page.getByLabel('Suggest', { exact: true }).click();
    await page
      .getByRole('button', { name: 'Suggest Place', exact: true })
      .click();
    const suggestLoc = page.getByRole('combobox', { name: 'Location' });
    await suggestLoc.fill('Sydney');
    await page
      .getByRole('button', { name: mockResults[0].address, exact: true })
      .click();
    await expect(suggestLoc).toHaveValue(mockResults[0].address);
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 4. Saved Places Manual & Paste URL tabs (no raw Latitude/Longitude fields)
    await page.goto('/places');
    await page.getByRole('button', { name: 'Add place', exact: true }).click();
    await expect(page.getByPlaceholder(/lat/i)).toHaveCount(0);
    await expect(page.getByPlaceholder(/lng/i)).toHaveCount(0);

    await page.getByRole('button', { name: 'Manual', exact: true }).click();
    await expect(page.getByText('Latitude')).toHaveCount(0);
    await expect(page.getByText('Longitude')).toHaveCount(0);
    const addressInput = page.getByRole('combobox', { name: 'Address' });
    await addressInput.fill('Sydney');
    await page
      .getByRole('button', { name: mockResults[0].address, exact: true })
      .click();
    await expect(addressInput).toHaveValue(mockResults[0].address);
    await assertNoHorizontalOverflow(page);
  });
}
