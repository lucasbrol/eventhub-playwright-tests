// UI: REQ-01 Event Search and REQ-02 Event Filters.
const { test, expect } = require('../../support/fixtures');
const { EventsPage } = require('../../pages/EventsPage');
const { EventDetailsPage } = require('../../pages/EventDetailsPage');

test.describe('Event search UI', () => {
  let eventsPage;

  test.beforeEach(async ({ page }) => {
    eventsPage = new EventsPage(page);
    await eventsPage.goto();
  });

  test('TS01 + TS02 - searching "rock" shows only rock events', { tag: ['@REQ-01', '@TS01', '@TS02'] }, async () => {
    await eventsPage.searchByName('rock');

    await expect(eventsPage.eventTitles).toHaveText(['Rock Festival', 'Rock Legends Tribute']);
    await expect(eventsPage.resultsCount).toHaveText('2 event(s) found');
  });

  test('shows a friendly message when no event matches', { tag: ['@REQ-01', '@negative'] }, async () => {
    await eventsPage.searchByName('zzz-no-match');

    await expect(eventsPage.noResults).toBeVisible();
    await expect(eventsPage.eventCards).toHaveCount(0);
  });

  test('TS03 - filters by category', { tag: ['@REQ-02', '@TS03'] }, async () => {
    await eventsPage.applyFilters({ category: 'Technology' });

    await expect(eventsPage.eventTitles).toHaveText(['Tech Conference 2027', 'Startup Pitch Day']);
  });

  test('TS04 - filters by date', { tag: ['@REQ-02', '@TS04'] }, async () => {
    await eventsPage.applyFilters({ date: '2026-12-12' });

    await expect(eventsPage.eventTitles).toHaveText(['Rock Festival', 'Stand-up Comedy Show']);
  });

  test('TS05 - filters by location', { tag: ['@REQ-02', '@TS05'] }, async () => {
    await eventsPage.applyFilters({ location: 'Belo Horizonte' });

    await expect(eventsPage.eventTitles).toHaveText(['Jazz Night', 'Startup Pitch Day', 'Rock Legends Tribute']);
  });

  test('clear button restores the full list', { tag: '@REQ-02' }, async () => {
    const total = await eventsPage.eventCards.count();
    await eventsPage.applyFilters({ category: 'Comedy' });
    await expect(eventsPage.eventCards).toHaveCount(1);

    await eventsPage.clearButton.click();

    await expect(eventsPage.eventCards).toHaveCount(total);
  });

  test('TS19 - selecting an event opens its details', { tag: ['@REQ-01', '@TS19'] }, async ({ page }) => {
    await eventsPage.searchByName('Jazz');
    await eventsPage.openEvent('Jazz Night');

    const details = new EventDetailsPage(page);
    await expect(page).toHaveURL(/#\/events\/2$/);
    await expect(details.heading).toHaveText('Jazz Night');
    await expect(details.availableTickets).toHaveText('40');
  });
});
