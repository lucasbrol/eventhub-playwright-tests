// UI: REQ-05 Reservation Cancellation.
// Test data is created through the API (fast), and only the behavior under test uses the UI.
const { test, expect } = require('../../support/fixtures');
const { MyReservationsPage } = require('../../pages/MyReservationsPage');
const { EventDetailsPage } = require('../../pages/EventDetailsPage');
const { LoginPage } = require('../../pages/LoginPage');
const { EVENTS } = require('../../support/test-data');

const EVENT = EVENTS.rockFestival;

test.describe('My reservations UI (REQ-05)', { tag: '@REQ-05' }, () => {
  test('TS10 + TS11 - cancelling a reservation updates its status and returns the tickets', { tag: ['@TS10', '@TS11'] }, async ({ alice, alicePage: page }) => {
    await alice.createReservationOrFail(EVENT.id, 3);
    const myReservations = new MyReservationsPage(page);
    const details = new EventDetailsPage(page);

    await details.goto(EVENT.id);
    await expect(details.availableTickets).toHaveText(String(EVENT.availableTickets - 3));

    await myReservations.goto();
    await expect(myReservations.statusOf(EVENT.name)).toHaveText('Pending payment');
    await myReservations.cancel(EVENT.name);

    await expect(myReservations.feedback).toHaveText('Reservation cancelled');
    await expect(myReservations.statusOf(EVENT.name)).toHaveText('Cancelled');
    await expect(myReservations.rowFor(EVENT.name).getByRole('button', { name: 'Cancel' })).toHaveCount(0);

    await details.goto(EVENT.id);
    await expect(details.availableTickets).toHaveText(String(EVENT.availableTickets));
  });

  test('TS21 - a user does not see reservations from other users', { tag: ['@TS21', '@authorization'] }, async ({ bob, alicePage: page }) => {
    await bob.createReservationOrFail(EVENT.id, 2);
    const myReservations = new MyReservationsPage(page);

    await myReservations.goto();

    await expect(myReservations.emptyMessage).toBeVisible();
    await expect(myReservations.rows).toHaveCount(0);
  });

  test('an anonymous user is asked to log in to see reservations', { tag: ['@auth', '@negative'] }, async ({ page }) => {
    await page.goto('/#/reservations');

    await expect(new LoginPage(page).heading).toBeVisible();
  });
});
