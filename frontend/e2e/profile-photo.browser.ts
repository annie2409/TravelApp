import { expect, test } from '@playwright/test';
import { assertNoHorizontalOverflow, FIXTURE_USER_ID, installMockedSession } from './helpers/mobileAuth';

for (const width of [320, 768, 1024, 1440]) {
  test('choose, crop, save and remove a profile photo at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: width === 320 ? 600 : 840 });
    await installMockedSession(page, baseURL);
    const profile = {
      id: FIXTURE_USER_ID, name: 'Mobile Layout', email: 'mobile-layout@example.test', avatar: null as string | null,
    };
    const writes: Array<string | null> = [];
    await page.route('**/rpc/my_profile', route => route.fulfill({ json: [profile] }));
    await page.route('**/rpc/save_profile_photo', route => {
      const body = route.request().postDataJSON();
      writes.push(body.photo_base64);
      profile.avatar = body.photo_base64 ? 'photo:00000000-0000-4000-8000-000000000001' : null;
      return route.fulfill({ json: profile });
    });
    await page.route('**/rpc/read_profile_photo', route => route.fulfill({ json: writes[0] }));
    await page.goto('/dashboard');
    const open = page.getByRole('button', { name: 'My Profile, Mobile Layout' });
    await open.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Avatar URL')).toHaveCount(0);
    const picker = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Upload photo' }).press('Enter');
    await (await picker).setFiles('src/app/icon.png');
    const preview = dialog.getByRole('img', { name: 'Profile photo preview' });
    await expect(preview).toBeVisible();
    const snapshot = () => preview.evaluate(el => (el as HTMLCanvasElement).toDataURL('image/jpeg', 0.85));
    const original = await snapshot();
    await dialog.getByRole('slider').press('ArrowRight');
    await expect.poll(snapshot).not.toBe(original);
    const zoomed = await snapshot();
    await preview.press('ArrowLeft');
    await expect.poll(snapshot).not.toBe(zoomed);
    await assertNoHorizontalOverflow(page);
    await expect(preview).toHaveCSS('border-radius', '9999px');
    const cropped = await snapshot();
    expect(writes).toHaveLength(0);
    const save = dialog.getByRole('button', { name: 'Save Changes' });
    await save.click();
    await expect(dialog.getByRole('status')).toContainText('successfully');
    expect(writes).toEqual([cropped.split(',')[1]]);
    expect(cropped.startsWith('data:image/jpeg;base64,')).toBe(true);
    await page.reload();
    const avatar = open.getByRole('img');
    await expect(avatar).toHaveAttribute('src', cropped);
    await expect.poll(() => avatar.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(320);
    await open.click();
    const remove = dialog.getByRole('button', { name: 'Remove photo' });
    await remove.click();
    await dialog.getByRole('button', { name: 'Undo' }).click();
    await expect(dialog.getByRole('img', { name: 'Mobile Layout' })).toHaveAttribute('src', cropped);
    await remove.click();
    await save.click();
    await expect(dialog.getByRole('status')).toContainText('successfully');
    await expect(open.getByText('ML')).toBeVisible();
    expect(writes).toEqual([cropped.split(',')[1], null]);
  });
}
