import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow, FIXTURE_TRIP_ID, FIXTURE_USER_ID, installMockedSession,
} from './helpers/mobileAuth';

for (const width of [320, 768, 1024, 1440]) {
  test('suggest a place from the personal library at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: width === 320 ? 600 : 840 });
    await installMockedSession(page, baseURL);
    const posts: unknown[] = [];
    await page.route('**/rest/v1/suggestions?**', (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      const body = route.request().postDataJSON();
      posts.push(body);
      return route.fulfill({ status: 201, json: {
        ...body, id: 's1', user: { id: FIXTURE_USER_ID, name: 'Sam' }, score: 0, votes: [],
      } });
    });

    await page.goto('/trip/' + FIXTURE_TRIP_ID + '?tab=voting');
    await page.getByRole('button', { name: 'Suggest Place' }).click();
    const choose = page.getByRole('button', { name: 'My Places' });
    await choose.click();
    const search = page.getByRole('searchbox', { name: 'Search saved places' });
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(choose).toBeFocused();
    await choose.press('Enter');
    await search.fill('Tokyo');
    const market = page.getByRole('button', { name: /Tsukiji Outer Market/ });
    await expect(market).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await search.press('Tab');
    await expect(market).toBeFocused();
    await market.press('Enter');
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Tsukiji Outer Market');
    await expect(page.getByLabel('Location', { exact: true })).toHaveValue('Tokyo');
    const why = page.getByLabel('Why visit?');
    await expect(why).toBeFocused();
    await expect(why).toHaveValue('');
    await why.fill('Fresh seafood for breakfast');
    await assertNoHorizontalOverflow(page);
    expect(posts).toHaveLength(0);
    await page.getByRole('button', { name: 'Add Suggestion' }).click();
    await expect(page.getByRole('heading', { name: 'Tsukiji Outer Market' })).toBeVisible();
    expect(posts).toEqual([{
      userId: FIXTURE_USER_ID, tripId: FIXTURE_TRIP_ID, title: 'Tsukiji Outer Market',
      location: 'Tokyo', placeId: '', description: 'Fresh seafood for breakfast',
    }]);
  });
}
