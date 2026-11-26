// @ts-check
const { defineConfig, devices } = require('@playwright/test');

// Bug mode runs the app on a different port, so it never reuses a "healthy" server
// that may already be running on port 3000.
const BUG_MODE = Boolean(process.env.EVENTHUB_BUGS);
const PORT = BUG_MODE ? 3001 : 3000;
const BASE_URL = `http://localhost:${PORT}`;

module.exports = defineConfig({
  testDir: './tests',

  // The demo app keeps its data in memory and every test resets it.
  // Running tests one at a time avoids one test changing data another test is using.
  fullyParallel: false,
  workers: 1,

  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'api',
      testDir: './tests/api',
    },
    {
      name: 'ui',
      testDir: './tests/ui',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Playwright starts the EventHub app before the tests and stops it afterwards.
  webServer: {
    command: 'node app/server.js',
    url: `${BASE_URL}/api/health`,
    env: {
      PORT: String(PORT),
      EVENTHUB_BUGS: process.env.EVENTHUB_BUGS || '',
    },
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
