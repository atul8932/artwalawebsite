/**
 * Visual regression: the React site vs. screenshots of the ORIGINAL HTML prototype
 * (tests/visual-baseline/page-<width>.png, captured with the same self-hosted fonts, reduced motion
 * and a frozen clock). Dynamic values (countdowns, dates, live seat count) are masked.
 */
import path from 'node:path';
import { test, expect } from './fixtures';

const WIDTHS = [320, 360, 375, 390, 414, 480, 768, 820, 1024, 1280, 1440, 1920, 2560];
test.use({ reducedMotion: 'reduce', deviceScaleFactor: 1 });

for (const width of WIDTHS) {
  test(`matches the original design at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 820 ? 800 : 900 });
    await page.clock.setFixedTime(new Date('2026-12-08T06:00:00Z'));
    // BASELINE=1 re-captures the reference images from the ORIGINAL prototype (run with --update-snapshots).
    if (process.env.BASELINE)
      await page.goto('file://' + path.resolve('tests/visual-baseline/original.html'));
    else await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`page-${width}.png`, {
      fullPage: true,
      animations: 'disabled',
      maxDiffPixelRatio: 0.002,
      threshold: 0.15,
      mask: [
        page.locator('.tm'),
        page.locator('.topbar span span:nth-child(3)'),
        page.locator('.date-pill'),
        page.locator('.seats b'),
        page.locator('.sticky small'),
      ],
    });
  });
}
