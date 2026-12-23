import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT) || 4173;
/** Set SITE_URL to check the deployed site instead of the local copy. */
const live = process.env.SITE_URL;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: live || `http://127.0.0.1:${port}` },
  webServer: live
    ? undefined
    : { command: 'node tools/serve.js', port, env: { PORT: String(port) }, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
