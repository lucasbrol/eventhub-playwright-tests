// Page Object: Event details and ticket selection (#/events/:id)
class EventDetailsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
    this.availableTickets = page.getByTestId('available-tickets');
    this.quantityInput = page.getByLabel('Number of tickets');
    this.reserveButton = page.getByRole('button', { name: 'Reserve' });
    this.errorAlert = page.getByRole('alert');
    this.soldOutMessage = page.getByText('Sold out');
  }

  async goto(eventId) {
    await this.page.goto(`/#/events/${eventId}`);
    await this.heading.waitFor();
  }

  async reserve(quantity) {
    await this.quantityInput.fill(String(quantity));
    await this.reserveButton.click();
  }
}

module.exports = { EventDetailsPage };
