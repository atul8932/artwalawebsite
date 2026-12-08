import { test, expect } from './fixtures';

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'owner@e2e.test';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'e2e-owner-password-123';

test.describe('admin', () => {
  test('unauthenticated users are sent to login; APIs return 401', async ({ page, request }) => {
    await page.goto('/admin/students');
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect((await request.get('/api/admin/students')).status()).toBe(401);
    expect(
      (
        await request.post('/api/admin/refunds', { data: {}, headers: { origin: 'http://localhost:3100' } })
      ).status(),
    ).toBe(401);
  });

  test('owner logs in, sees dashboard, updates content and sees it on the site', async ({ page }) => {
    await page.goto('/admin/login');
    await page.fill('#a-email', EMAIL);
    await page.fill('#a-pass', PASSWORD);
    await page.getByRole('button', { name: 'Login' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/admin/content');
    await page.locator('summary', { hasText: 'Public numbers' }).click();
    const field = page.locator('label', { hasText: /^studentsTaught/ }).locator('input');
    await field.fill('2345');
    await page.getByRole('button', { name: 'Save Public numbers' }).click();
    await expect(page.getByText('✓ Saved')).toBeVisible();
    await page.goto('/');
    await expect(page.locator('[data-count]')).toHaveAttribute('data-count', '2345');
    // restore
    await page.goto('/admin/content');
    await page.locator('summary', { hasText: 'Public numbers' }).click();
    await page
      .locator('label', { hasText: /^studentsTaught/ })
      .locator('input')
      .fill('2000');
    await page.getByRole('button', { name: 'Save Public numbers' }).click();
    await expect(page.getByText('✓ Saved')).toBeVisible();
  });
});

test.describe('admin photos & videos', () => {
  test('owner adds a masterpiece with "+ Add more", uploads a photo, and it appears on the site', async ({
    page,
  }) => {
    const name = 'E2E Artist ' + Date.now().toString(36);
    await page.goto('/admin/login');
    await page.fill('#a-email', EMAIL);
    await page.fill('#a-pass', PASSWORD);
    await page.getByRole('button', { name: 'Login' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.getByRole('link', { name: 'Photos & videos' }).click();
    await expect(page.getByRole('heading', { name: 'Photos & videos', level: 1 })).toBeVisible();
    // every section says where it appears on the site
    await expect(page.getByText('Website pe kahan dikhta hai:').first()).toBeVisible();

    const section = page.locator('section', { has: page.getByRole('heading', { name: /Masterpieces/ }) });
    await section.getByRole('button', { name: '+ Add more' }).click();
    const item = section.locator('.list-item').last();
    await item.locator('input[type=file]').setInputFiles('tests/e2e/assets/artwork.png');
    await expect(item.locator('img.mp-thumb').first()).toHaveAttribute('src', /^\/media\//);
    await item.getByLabel(/Student ka naam/).fill(name);
    await item.getByLabel(/permission/).check();
    await item.getByLabel(/Published/).check();
    await item.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(item.getByText('✓ Saved')).toBeVisible();
    const src = await item.locator('img.mp-thumb').first().getAttribute('src');

    // the uploaded file is served, and the library shows where it is used
    expect((await page.request.get(src!)).headers()['content-type']).toBe('image/png');
    await page.goto('/admin/media/library');
    await expect(
      page
        .locator('.lib-card', { hasText: 'artwork.png' })
        .first()
        .getByText(/Masterpieces/),
    ).toBeVisible();

    await expect(async () => {
      await page.goto('/');
      await expect(page.locator(`img[src="${src}"]`).first()).toBeAttached({ timeout: 2000 });
    }).toPass({ timeout: 20_000 });

    // clean up
    await page.goto('/admin/media');
    const again = page
      .locator('section', { has: page.getByRole('heading', { name: /Masterpieces/ }) })
      .locator('.list-item', { hasText: name });
    await again.getByRole('button', { name: 'Edit' }).click();
    page.once('dialog', (d) => d.accept());
    await again.getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('.list-item', { hasText: name })).toHaveCount(0);
  });
});
