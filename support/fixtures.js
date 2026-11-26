// Custom Playwright fixtures.
//
// A fixture prepares something a test needs and hands it to the test.
// Tests ask for fixtures by name:  test('...', async ({ alice, page }) => { ... })

const base = require('@playwright/test');
const { EventHubApi } = require('./eventhub-api');
const { USERS } = require('./test-data');

async function loggedInClient(request, user) {
  const api = new EventHubApi(request);
  const response = await api.login(user);
  if (!response.ok()) throw new Error(`Login failed for ${user.username}: ${response.status()}`);
  return api;
}

const test = base.test.extend({
  // Runs automatically before EVERY test: restores the seed data so tests are independent.
  resetData: [
    async ({ request }, use) => {
      const response = await request.post('/api/test/reset');
      if (response.status() !== 204) throw new Error('Could not reset the EventHub test data');
      await use();
    },
    { auto: true },
  ],

  // The clients below depend on resetData, so they are always created AFTER the reset
  // (the reset also clears login sessions).

  // API client without a token (anonymous user).
  anonymous: async ({ request, resetData }, use) => {
    await use(new EventHubApi(request));
  },

  // API clients already logged in as Alice / Bob.
  alice: async ({ request, resetData }, use) => {
    await use(await loggedInClient(request, USERS.alice));
  },

  bob: async ({ request, resetData }, use) => {
    await use(await loggedInClient(request, USERS.bob));
  },

  // Browser page where Alice is already logged in.
  // The login happens through the API (fast and stable); only the UI under test is clicked.
  alicePage: async ({ page, alice }, use) => {
    const me = { id: 1, username: USERS.alice.username };
    await page.addInitScript(
      ([token, user]) => {
        window.localStorage.setItem('eventhub.token', token);
        window.localStorage.setItem('eventhub.user', JSON.stringify(user));
      },
      [alice.token, me],
    );
    await use(page);
  },
});

module.exports = { test, expect: base.expect };
