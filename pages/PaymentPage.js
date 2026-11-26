// Page Object: Payment (#/reservations/:id/payment) and Confirmation (#/reservations/:id/confirmation)
class PaymentPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Payment' });
    this.summary = page.getByTestId('reservation-summary');
    this.cardHolderInput = page.getByLabel('Card holder');
    this.cardNumberInput = page.getByLabel('Card number');
    this.expiryInput = page.getByLabel('Expiry (MM/YY)');
    this.cvvInput = page.getByLabel('CVV');
    this.payButton = page.getByRole('button', { name: 'Pay now' });
    this.errorAlert = page.getByRole('alert');

    // Confirmation screen
    this.confirmationHeading = page.getByRole('heading', { name: 'Reservation confirmed' });
    this.confirmationCode = page.getByTestId('confirmation-code');
  }

  async pay({ cardHolder, cardNumber, expiry, cvv }) {
    await this.cardHolderInput.fill(cardHolder);
    await this.cardNumberInput.fill(cardNumber);
    await this.expiryInput.fill(expiry);
    await this.cvvInput.fill(cvv);
    await this.payButton.click();
  }
}

module.exports = { PaymentPage };
