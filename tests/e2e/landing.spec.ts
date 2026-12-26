import { test, expect } from './fixtures';

const WIDTHS = [320, 360, 375, 390, 414, 480, 768, 820, 1024, 1280, 1440, 1920, 2560];

test.describe('landing page', () => {
  test('renders server-side with SEO metadata and structured data', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Artwala Academy Portrait Course');
    await expect(page.locator('h1')).toContainText('Zero se Realistic Portrait');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https?:\/\/[^/]+\/?$/);
    const ld = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? '{}',
    );
    const types = ld['@graph'].map((n: { '@type': string }) => n['@type']);
    expect(types).toEqual(expect.arrayContaining(['EducationalOrganization', 'Course', 'FAQPage']));
    expect(JSON.stringify(ld)).not.toContain('aggregateRating');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-Latn');
  });

  for (const width of WIDTHS) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const brokenImages = await page.evaluate(
        () => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
      );
      expect(brokenImages).toBe(0);
    });
  }

  test('countdown is server-driven and survives refresh', async ({ page }) => {
    await page.goto('/');
    const tm = page.locator('.topbar .tm');
    await expect(tm).toHaveText(/\d{2}h \d{2}m \d{2}s/);
    const t1 = await tm.textContent();
    await page.reload();
    await expect(tm).toHaveText(/\d{2}h \d{2}m \d{2}s/);
    const t2 = await tm.textContent();
    // never resets to a fresh full countdown on reload
    expect(t2!.localeCompare(t1!) <= 0 || t2 === t1).toBeTruthy();
  });

  test('FAQ accordion opens and closes with keyboard', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('#faq details').first();
    await first.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('open', '');
    await page.keyboard.press('Enter');
    await expect(first).not.toHaveAttribute('open', '');
  });

  test('testimonial carousel moves its dots on swipe (mobile)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/');
    const dots = page.locator('#tdots i');
    await expect(dots.nth(0)).toHaveClass(/on/);
    await page
      .locator('#tswipe')
      .evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    await expect(dots.last()).toHaveClass(/on/);
  });

  test('legal pages exist and admin is not indexable', async ({ page, request }) => {
    for (const p of [
      '/privacy-policy',
      '/terms-and-conditions',
      '/refund-policy',
      '/money-back-guarantee',
      '/contact',
    ]) {
      expect((await request.get(p)).status()).toBe(200);
    }
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/Disallow/);
    const admin = await request.get('/admin/login');
    expect(admin.headers()['x-robots-tag']).toContain('noindex');
    await page.goto('/contact');
    await expect(page.locator('h1')).toHaveText('Contact us');
  });

  test('security headers are present', async ({ request }) => {
    const h = (await request.get('/')).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).toContain('https://checkout.razorpay.com');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['permissions-policy']).toContain('camera=()');
    expect(h['x-powered-by']).toBeUndefined();
  });
});
