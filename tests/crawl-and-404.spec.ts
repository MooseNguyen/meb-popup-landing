import { expect, test } from '@playwright/test';

// The site URL the test build is made with (see playwright.config.ts)
const SITE_URL = 'https://meb-popup.example.com';

test.describe('crawling', () => {
  test('robots.txt allows crawling and points to the sitemap on the site URL', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.ok()).toBe(true);
    const body = await response.text();
    expect(body).toContain('User-agent: *');
    expect(body).toContain('Allow: /');
    expect(body).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });

  test('sitemap.xml lists the home page on the site URL', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.ok()).toBe(true);
    const body = await response.text();
    expect(body).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(body).toContain(`<loc>${SITE_URL}/</loc>`);
  });
});

test.describe('not-found page', () => {
  test('tells the visitor the page is missing and leads back home', async ({ page }) => {
    await page.goto('/404.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang này');
    await expect(page.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('runs no script and fits the screen', async ({ page }) => {
    await page.goto('/404.html');
    await expect(page.locator('script')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  });
});
