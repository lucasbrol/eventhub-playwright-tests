// REQ-06 Payment Validation and REQ-07 Reservation Confirmation.
const { test, expect } = require('../../support/fixtures');
const { EVENTS, PAYMENT, INVALID_PAYMENTS } = require('../../support/test-data');

test.describe('Payment API', () => {
  let reservation;

  // "Given" step shared by every test in this file: Alice has a reservation waiting for payment.
  test.beforeEach(async ({ alice }) => {
    reservation = await alice.createReservationOrFail(EVENTS.rockFestival.id, 2);
  });

  test('TS15 - a valid payment confirms the reservation', { tag: ['@REQ-07', '@TS15'] }, async ({ alice }) => {
    const response = await alice.payReservation(reservation.id, PAYMENT.valid);

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe('confirmed');
    expect(body.confirmationCode).toMatch(/^EVH-[A-F0-9]{6}$/);

    // Do not trust only the response: read the reservation again to check what was saved.
    const saved = await (await alice.getReservation(reservation.id)).json();
    expect(saved).toMatchObject({ status: 'confirmed', confirmationCode: body.confirmationCode });
  });

  // TS13: one test per invalid field (data-driven).
  for (const { title, change, field } of INVALID_PAYMENTS) {
    test(`TS13 - rejects payment with ${title}`, { tag: ['@REQ-06', '@TS13', '@negative', '@BUG-002'] }, async ({ alice }) => {
      const response = await alice.payReservation(reservation.id, { ...PAYMENT.valid, ...change });

      expect(response.status()).toBe(422);
      const body = await response.json();
      expect(body.error).toBe('Invalid payment information');
      expect(body.details.map((detail) => detail.field)).toContain(field);
    });
  }

  test('TS16 - an invalid payment does NOT confirm the reservation', { tag: ['@REQ-07', '@TS16', '@negative', '@BUG-002'] }, async ({ alice }) => {
    await alice.payReservation(reservation.id, { ...PAYMENT.valid, cardNumber: '1234' });

    const saved = await (await alice.getReservation(reservation.id)).json();
    expect(saved.status).toBe('pending_payment');
    expect(saved.confirmationCode).toBeNull();
  });

  test('TS13 - rejects a payment with an empty body', { tag: ['@REQ-06', '@TS13', '@negative', '@BUG-002'] }, async ({ alice }) => {
    const response = await alice.payReservation(reservation.id, {});

    expect(response.status()).toBe(422);
    const fields = (await response.json()).details.map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['cardHolder', 'cardNumber', 'expiry', 'cvv']));
  });

  test('TS14 - a declined card returns 402 and the reservation stays unconfirmed', { tag: ['@REQ-06', '@TS14', '@negative'] }, async ({ alice }) => {
    const response = await alice.payReservation(reservation.id, PAYMENT.declined);

    expect(response.status()).toBe(402);
    const saved = await (await alice.getReservation(reservation.id)).json();
    expect(saved.status).toBe('pending_payment');
  });

  test('after a failed payment, the user can retry with a valid card', { tag: '@REQ-06' }, async ({ alice }) => {
    await alice.payReservation(reservation.id, PAYMENT.declined);

    const retry = await alice.payReservation(reservation.id, PAYMENT.valid);

    expect(retry.status()).toBe(200);
    expect((await retry.json()).status).toBe('confirmed');
  });

  test('a confirmed reservation cannot be paid twice', { tag: '@negative' }, async ({ alice }) => {
    await alice.payReservation(reservation.id, PAYMENT.valid);

    const secondPayment = await alice.payReservation(reservation.id, PAYMENT.valid);

    expect(secondPayment.status()).toBe(409);
  });

  test('a user cannot pay for another user reservation', { tag: ['@authorization', '@negative'] }, async ({ bob }) => {
    const response = await bob.payReservation(reservation.id, PAYMENT.valid);

    expect(response.status()).toBe(403);
  });
});
