import { expect, test } from '@playwright/test';
import { TEST_FORM_URL } from '../playwright.config';

const ZONE_PRICES = {
  A1: '900.000đ',
  A2: '900.000đ',
  B1: '800.000đ',
  B2: '700.000đ',
  C1: '650.000đ',
  C2: '600.000đ',
  C3: '500.000đ',
} as const;

test.describe('content', () => {
  test('shows the event essentials and every zone price', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'The Holiday Edit' })).toBeVisible();
    await expect(page.getByText('15, 16 và 17 tháng 1, 2027')).toBeVisible();
    await expect(page.getByText('5 Trần Quý Khoách, P. Tân Định, TP.HCM')).toBeVisible();

    for (const [zone, price] of Object.entries(ZONE_PRICES)) {
      const button = page.locator(`button[data-zone="${zone}"]`);
      await expect(button).toContainText(price);
    }
    await expect(page.getByText('Meb nhận 5% tổng doanh thu')).toBeVisible();
  });

  test('every register link opens the configured Google Form safely', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('[data-register-link]');
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', TEST_FORM_URL);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('share-preview metadata uses absolute URLs and valid structured data', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://meb-popup.example.com/og-image.jpg',
    );
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    const event = JSON.parse(jsonLd ?? '{}') as { '@type'?: string; startDate?: string; endDate?: string };
    expect(event).toMatchObject({ '@type': 'Event', startDate: '2027-01-15', endDate: '2027-01-17' });
  });
});

test.describe('zone picker', () => {
  test('can be used with the keyboard alone', async ({ page }) => {
    await page.goto('/');
    const a2 = page.locator('button[data-zone="A2"]');
    await a2.focus();
    await page.keyboard.press('Enter');

    await expect(a2).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('button[data-zone="A1"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-zone-summary]')).toHaveText('Đã chọn A2: Sân giếng trời, 900.000đ / ngày');
  });

  test('3D map loads when scrolled into view and stays in sync with the list', async ({ page }) => {
    await page.goto('/');
    const map = page.locator('.zone-map');
    await expect(map).toHaveAttribute('data-state', 'idle');

    await map.scrollIntoViewIfNeeded();
    await expect(map).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await expect(map.locator('canvas')).toBeVisible();

    await page.locator('button[data-zone="C2"]').click();
    await expect(map.locator('.zone-label.is-selected')).toHaveText('C2');
  });

  test('falls back to a photo when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl' || type === 'webgl2') return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await page.goto('/');
    const map = page.locator('.zone-map');
    await map.scrollIntoViewIfNeeded();

    await expect(map).toHaveAttribute('data-state', 'fallback');
    await expect(map.locator('img')).toBeVisible();
    await expect(map.getByText('không hiển thị được sơ đồ 3D')).toBeVisible();

    await page.locator('button[data-zone="B1"]').click();
    await expect(page.locator('[data-zone-summary]')).toContainText('B1');
  });
});

test.describe('mobile layout', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile only');

  test('has no horizontal overflow', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('sticky register button appears after the hero and hides at the final call to action', async ({ page }) => {
    await page.goto('/');
    const sticky = page.locator('.sticky-cta');
    await expect(sticky).toHaveAttribute('data-visible', 'false');

    await page.locator('.requirements').scrollIntoViewIfNeeded();
    await expect(sticky).toHaveAttribute('data-visible', 'true');

    await page.locator('.register').scrollIntoViewIfNeeded();
    await expect(sticky).toHaveAttribute('data-visible', 'false');
  });
});
