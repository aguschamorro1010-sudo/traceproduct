import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Every test works on its own products, so they can run side by side.
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'es-ES',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    // CI installs Playwright's Chromium. A developer machine uses its own Chrome.
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  // Production build with throwaway data. Fails if the ports are taken instead of
  // running the tests against somebody's development data.
  webServer: {
    command: 'node ../../infrastructure/local/dev.mjs --e2e',
    url: 'http://localhost:3000/api/v1/health/ready',
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
    timeout: 90_000,
  },
});
