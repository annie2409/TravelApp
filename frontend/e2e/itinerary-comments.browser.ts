import { expect, test } from '@playwright/test';
import { FIXTURE_TRIP_ID, installMockedSession } from './helpers/mobileAuth';

test('itinerary cards disclose comments individually and keep totals after reading', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL);
  await page.routeWebSocket(/.*/, socket => socket.close());
  let unread = 1;
  const loaded: string[] = [];
  await page.route('**/rest/v1/rpc/trip_comment_counts', route => {
    expect(route.request().postDataJSON()).toEqual({ trip_id: FIXTURE_TRIP_ID });
    return route.fulfill({ json: [
      { kind: 'activity', targetId: 'item-1', total: 2, unread },
      { kind: 'activity', targetId: 'item-2', total: 1, unread: 0 },
    ] });
  });
  await page.route('**/rest/v1/trip_comments?*', route => {
    const item = new URL(route.request().url()).searchParams.get('itemId');
    loaded.push(item ?? '');
    return route.fulfill({ json: item === 'eq.item-1' ? [
      { id: 'latest', content: 'See you there!', user: { name: 'Alex' } },
      { id: 'first', content: 'Meet at noon', user: { name: 'Sam' } },
    ] : [] });
  });
  await page.route('**/rest/v1/rpc/mark_trip_comments_read', route => {
    expect(route.request().postDataJSON()).toEqual({ comment_id: 'latest' });
    unread = 0;
    return route.fulfill({ json: null });
  });

  await page.goto(`/trip/${FIXTURE_TRIP_ID}`);
  const first = page.getByRole('button', { name: /^2 comments/ });
  const empty = page.getByRole('button', { name: 'No comments', exact: true });
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(first.getByText('1 unread')).toBeVisible();
  await expect(page.getByRole('button', { name: '1 comment', exact: true })).toBeVisible();
  await expect(empty).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Write a comment' })).toHaveCount(0);
  expect(loaded).toEqual([]);

  await first.press('Enter');
  await expect(page.getByText('See you there!')).toBeVisible();
  await expect(page.getByText('1 unread')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hide comments (2)' }).press('Space');
  await expect(first).toHaveAccessibleName('2 comments');
  await expect(page.getByText('See you there!')).toHaveCount(0);
  await empty.click();
  await expect(page.getByText('No comments yet.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Write a comment' })).toBeEditable();
  expect(loaded).toEqual(['eq.item-1', 'eq.item-3']);
});
