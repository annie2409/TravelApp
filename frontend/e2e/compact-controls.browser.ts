import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, installMockedSession } from './helpers/mobileAuth';

test.use({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true });

test('dashboard controls, popovers, and place inputs fit a narrow phone', async ({ page, baseURL }) => {
  await installMockedSession(page, baseURL);
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('button', { name: 'Places' })).toBeVisible();
  const targets = await nav.getByRole('button').evaluateAll(buttons =>
    buttons.map(button => {
      const { left, right, height } = button.getBoundingClientRect();
      return { left, right, height };
    })
  );
  for (const [index, target] of targets.entries()) {
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.left).toBeGreaterThanOrEqual(index ? targets[index - 1].right + 8 : 0);
    expect(target.right).toBeLessThanOrEqual(320);
  }

  await nav.getByRole('button', { name: 'Appearance' }).click();
  await expect(page.getByRole('dialog', { name: 'Appearance settings' })).toBeInViewport({ ratio: 1 });
  await nav.getByRole('button', { name: 'Notifications' }).click();
  await expect(page.getByText('All caught up!')).toBeInViewport({ ratio: 1 });
  await nav.getByRole('button', { name: /My Profile/ }).click();
  const profile = page.getByRole('dialog', { name: 'My Profile' });
  await expect(profile.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(profile).toBeHidden();

  await page.getByRole('button', { name: 'New Trip' }).click();
  const start = await page.getByLabel('Start Date').boundingBox();
  const end = await page.getByLabel('End Date').boundingBox();
  expect(start && end && end.y >= start.y + start.height + 12).toBe(true);
  await page.keyboard.press('Escape');
  await nav.getByRole('button', { name: 'Places' }).click();
  await expect(page.getByRole('button', { name: 'Add place' })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Add place' }).click();
  const sources = page.getByRole('dialog', { name: 'Add a Place' });
  for (const name of ['Google Maps', 'YouTube', 'Manual']) {
    await expect(sources.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
});
