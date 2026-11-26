// Page Object: Event search and filters (#/)
//
// A Page Object keeps the "how" (locators, clicks) in one place.
// Tests only describe the "what": search, filter, open an event.
// If the page HTML changes, only this file needs to be updated.
class EventsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.nameInput = page.getByLabel('Event name');
    this.categorySelect = page.getByLabel('Category');
    this.dateInput = page.getByLabel('Date');
    this.locationSelect = page.getByLabel('Location');
    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.clearButton = page.getByRole('button', { name: 'Clear' });
    this.eventCards = page.getByTestId('event-card');
    this.eventTitles = this.eventCards.getByRole('heading');
    this.resultsCount = page.locator('#results-count');
    this.noResults = page.getByText('No events found');
  }

  async goto() {
    await this.page.goto('/#/');
    await this.eventCards.first().waitFor();
  }

  async searchByName(name) {
    await this.nameInput.fill(name);
    await this.searchButton.click();
  }

  /** @param {{ category?: string, date?: string, location?: string }} filters */
  async applyFilters({ category, date, location }) {
    if (category) await this.categorySelect.selectOption(category);
    if (date) await this.dateInput.fill(date);
    if (location) await this.locationSelect.selectOption(location);
    await this.searchButton.click();
  }

  async openEvent(name) {
    const card = this.eventCards.filter({ has: this.page.getByRole('heading', { name, exact: true }) });
    await card.getByRole('link', { name: 'View details' }).click();
  }
}

module.exports = { EventsPage };
