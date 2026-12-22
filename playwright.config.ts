import { defineConfig, devices } from '@playwright/test';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
/* PLAYWRIGHT_CHROMIUM points to an already installed browser, if there is one. */
const launchOptions = { executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:4173${base}/`, timezoneId: 'Asia/Kolkata', trace: 'retain-on-failure', launchOptions },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: { command: 'node tests/support/serve.mjs', url: `http://localhost:4173${base}/`, reuseExistingServer: false },
});
