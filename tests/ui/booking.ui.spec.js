// UI: reservation and payment flow (REQ-03, REQ-04, REQ-06, REQ-07).
const { test, expect } = require('../../support/fixtures');
const { LoginPage } = require('../../pages/LoginPage');
const { EventDetailsPage } = require('../../pages/EventDetailsPage');
const { PaymentPage } = require('../../pages/PaymentPage');
const { MyReservationsPage } = require('../../pages/MyReservationsPage');
const { USERS, EVENTS, PAYMENT } = require('../../support/test-data');

const EVENT = EVENTS.rockFestival;

test.describe('Booking flow UI', () => {
  test('TS20 + TS15 - user reserves tickets, pays and sees the confirmation', { tag: ['@REQ-04', '@REQ-07', '@TS20', '@TS15', '@smoke'] }, async ({ alicePage: page }) => {
    const details = new EventDetailsPage(page);
    const payment = new PaymentPage(page);

    await details.goto(EVENT.id);
    await details.reserve(2);

    // TS20: after selecting tickets, the user is taken to the payment page
    await expect(payment.heading).toBeVisible();
    await expect(payment.summary).toContainText(EVENT.name);
    await expect(payment.summary).toContainText('2 ticket(s)');
    await expect(payment.summary).toContainText(`R$ ${2 * EVENT.price}`);

    await payment.pay(PAYMENT.valid);

    // TS15: confirmation is displayed after a successful payment
    await expect(payment.confirmationHeading).toBeVisible();
    await expect(payment.confirmationCode).toHaveText(/^EVH-[A-F0-9]{6}$/);

    const myReservations = new MyReservationsPage(page);
    await myReservations.goto();
    await expect(myReservations.statusOf(EVENT.name)).toHaveText('Confirmed');
  });

  test('an anonymous user is sent to login and comes back to the event after logging in', { tag: '@auth' }, async ({ page }) => {
    const details = new EventDetailsPage(page);
    const login = new LoginPage(page);

    await details.goto(EVENT.id);
    await details.reserve(1);

    await expect(login.heading).toBeVisible();
    await login.login(USERS.alice);

    await expect(login.loggedUser).toHaveText('Hi, alice');
    await expect(details.heading).toHaveText(EVENT.name);
  });

  test('shows an error for a wrong password', { tag: ['@auth', '@negative'] }, async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto();

    await login.login({ username: 'alice', password: 'wrong' });

    await expect(login.errorAlert).toHaveText('Invalid username or password');
    await expect(login.loggedUser).toHaveCount(0);
  });

  test('TS07 - reserving 7 tickets shows an error and keeps the tickets available', { tag: ['@REQ-03', '@TS07', '@negative', '@BUG-001'] }, async ({ alicePage: page }) => {
    const details = new EventDetailsPage(page);
    await details.goto(EVENT.id);

    await details.reserve(7);

    await expect(details.errorAlert).toHaveText('quantity must be between 1 and 6');
    await expect(page).toHaveURL(new RegExp(`#/events/${EVENT.id}$`));
    await details.goto(EVENT.id);
    await expect(details.availableTickets).toHaveText(String(EVENT.availableTickets));
  });

  test('TS09 - a sold-out event cannot be reserved', { tag: ['@REQ-04', '@TS09', '@negative'] }, async ({ alicePage: page }) => {
    const details = new EventDetailsPage(page);

    await details.goto(EVENTS.soldOut.id);

    await expect(details.soldOutMessage).toBeVisible();
    await expect(details.availableTickets).toHaveText('0');
    await expect(details.reserveButton).toBeDisabled();
  });

  test('TS13 + TS16 - invalid card data is rejected and no confirmation is shown', { tag: ['@REQ-06', '@REQ-07', '@TS13', '@TS16', '@negative', '@BUG-002'] }, async ({ alicePage: page }) => {
    const details = new EventDetailsPage(page);
    const payment = new PaymentPage(page);
    await details.goto(EVENT.id);
    await details.reserve(1);

    await payment.pay({ ...PAYMENT.valid, cardNumber: '1234 5678', cvv: '1' });

    await expect(payment.errorAlert).toContainText('Invalid payment information');
    await expect(payment.errorAlert).toContainText('Card number must have exactly 16 digits');
    await expect(payment.confirmationHeading).toHaveCount(0);

    const myReservations = new MyReservationsPage(page);
    await myReservations.goto();
    await expect(myReservations.statusOf(EVENT.name)).toHaveText('Pending payment');
  });

  test('TS14 - a declined card shows an error and no confirmation', { tag: ['@REQ-06', '@TS14', '@negative'] }, async ({ alicePage: page }) => {
    const details = new EventDetailsPage(page);
    const payment = new PaymentPage(page);
    await details.goto(EVENT.id);
    await details.reserve(1);

    await payment.pay(PAYMENT.declined);

    await expect(payment.errorAlert).toHaveText('Payment declined by the card issuer');
    await expect(payment.confirmationHeading).toHaveCount(0);
  });
});
