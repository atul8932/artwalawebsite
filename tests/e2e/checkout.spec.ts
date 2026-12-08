/** Checkout flows. The Razorpay gateway is MOCKED (fake checkout.js + local mock API) — see fixtures.ts. */
import { test, expect, mockRazorpayCheckout, fillEnrollment, uniquePhone } from './fixtures';

test.describe('checkout', () => {
  test('nav Join opens the modal with focus trapped; Escape closes and restores focus', async ({ page }) => {
    await page.goto('/');
    const join = page.locator('nav [data-join]');
    await join.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('#plan-basic')).toBeChecked();
    for (let i = 0; i < 15; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.sheet'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(join).toBeFocused();
  });

  test('Pro button preselects the Pro plan', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-plan="pro"]').click();
    await expect(page.locator('#plan-pro')).toBeChecked();
  });

  test('invalid form shows Hinglish errors and does not proceed', async ({ page }) => {
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await expect(page.locator('#err1')).toHaveText('Apna naam likho.');
    await fillEnrollment(page, { phone: '12345', terms: false });
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await expect(page.locator('#err1')).toContainText('Sahi 10 digit WhatsApp number');
    await page.fill('#f-phone', uniquePhone());
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await expect(page.locator('#err1')).toContainText('Terms');
    await expect(page.locator('#f-consent')).not.toBeChecked(); // marketing consent is opt-in
  });

  test('successful payment shows the welcome screen only after server confirmation', async ({ page }) => {
    await mockRazorpayCheckout(page, 'success');
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await fillEnrollment(page);
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await expect(page.locator('#sum-price')).toHaveText('₹1,499');
    const pay = page.locator('#pay');
    await pay.click();
    await expect(page.getByRole('heading', { name: /Welcome to Artwala Academy/ })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('#step3')).toContainText(/AW\d{2}-[0-9A-Z]{6}/);
    expect(
      await page.evaluate(
        () => (window as unknown as { __rzpLastOptions: { amount: number } }).__rzpLastOptions.amount,
      ),
    ).toBe(149_900);
  });

  test('double-clicking Pay opens one payment only', async ({ page }) => {
    await mockRazorpayCheckout(page, 'cancel');
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await fillEnrollment(page);
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await page.locator('#pay').dblclick();
    await expect(page.locator('.status-box')).toContainText('Payment complete nahi hua');
    expect(await page.evaluate(() => (window as unknown as { __rzpOpened: number }).__rzpOpened)).toBe(1);
  });

  test('cancelled payment lets the student retry', async ({ page }) => {
    await mockRazorpayCheckout(page, 'cancel');
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await fillEnrollment(page);
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await page.locator('#pay').click();
    await expect(page.locator('.status-box')).toContainText('Payment complete nahi hua');
    await expect(page.locator('#pay')).toContainText('Dobara pay karo');
  });

  test('failed payment shows a truthful message and no welcome screen', async ({ page }) => {
    await mockRazorpayCheckout(page, 'fail');
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await fillEnrollment(page);
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await page.locator('#pay').click();
    await expect(page.locator('.status-box')).toContainText('Payment fail ho gaya');
    await expect(page.locator('#step3')).toHaveCount(0);
  });

  test('payment recovery page works with the token in the URL fragment', async ({ page }) => {
    await mockRazorpayCheckout(page, 'success');
    await page.goto('/');
    await page.locator('nav [data-join]').click();
    await fillEnrollment(page);
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await page.locator('#pay').click();
    await expect(page.locator('#step3')).toBeVisible({ timeout: 15_000 });
    const token = await page.evaluate(
      () => JSON.parse(sessionStorage.getItem('aw-checkout') ?? '{}').token as string,
    );
    await page.goto('/enroll/status#' + token);
    await expect(page.locator('.sum')).toContainText(/AW\d{2}-/);
  });
});
