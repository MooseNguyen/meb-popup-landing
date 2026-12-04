import { defineConfig, devices } from '@playwright/test';

export const TEST_FORM_URL = 'https://forms.gle/playwright-test-form';
const PORT = 4173;

// Tests run against the production build, with fixed public URLs, so they
// check the same HTML that gets deployed.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_REGISTER_FORM_URL: TEST_FORM_URL,
      VITE_SITE_URL: 'https://meb-popup.example.com',
    },
    timeout: 120_000,
  },
});
