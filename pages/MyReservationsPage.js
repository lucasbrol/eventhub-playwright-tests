// Page Object: My reservations (#/reservations)
class MyReservationsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'My reservations' });
    this.rows = page.getByTestId('reservation-row');
    this.emptyMessage = page.getByText('You have no reservations yet.');
    this.feedback = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/#/reservations');
    await this.heading.waitFor();
  }

  rowFor(eventName) {
    return this.rows.filter({ hasText: eventName });
  }

  statusOf(eventName) {
    return this.rowFor(eventName).getByTestId('reservation-status');
  }

  async cancel(eventName) {
    await this.rowFor(eventName).getByRole('button', { name: 'Cancel' }).click();
  }
}

module.exports = { MyReservationsPage };
