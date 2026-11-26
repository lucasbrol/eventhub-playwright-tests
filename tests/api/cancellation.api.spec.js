// REQ-05 Reservation Cancellation (including authorization: TS21).
const { test, expect } = require('../../support/fixtures');
const { EVENTS, PAYMENT } = require('../../support/test-data');

const EVENT = EVENTS.rockFestival;

test.describe('Cancellation API (REQ-05)', { tag: '@REQ-05' }, () => {
  test('TS10 - the user can cancel their own reservation', { tag: '@TS10' }, async ({ alice }) => {
    const reservation = await alice.createReservationOrFail(EVENT.id, 2);

    const response = await alice.cancelReservation(reservation.id);

    expect(response.status()).toBe(204);
    const saved = await (await alice.getReservation(reservation.id)).json();
    expect(saved.status).toBe('cancelled');
  });

  test('TS10 - a confirmed (paid) reservation can also be cancelled', { tag: '@TS10' }, async ({ alice }) => {
    const reservation = await alice.createReservationOrFail(EVENT.id, 1);
    await alice.payReservation(reservation.id, PAYMENT.valid);

    const response = await alice.cancelReservation(reservation.id);

    expect(response.status()).toBe(204);
  });

  test('TS11 - cancelling returns the tickets to the event', { tag: '@TS11' }, async ({ alice }) => {
    const initial = await alice.getAvailableTickets(EVENT.id);
    const reservation = await alice.createReservationOrFail(EVENT.id, 5);
    expect(await alice.getAvailableTickets(EVENT.id)).toBe(initial - 5);

    await alice.cancelReservation(reservation.id);

    expect(await alice.getAvailableTickets(EVENT.id)).toBe(initial);
  });

  test('TS12 - the user can reserve again after cancelling', { tag: '@TS12' }, async ({ alice }) => {
    // Uses the event with only 3 tickets: without the cancellation, the second reservation would fail.
    const { id, availableTickets } = EVENTS.almostSoldOut;
    const first = await alice.createReservationOrFail(id, availableTickets);
    await alice.cancelReservation(first.id);

    const second = await alice.createReservation({ eventId: id, quantity: availableTickets });

    expect(second.status()).toBe(201);
  });

  test('TS21 - a user cannot cancel another user reservation', { tag: ['@TS21', '@authorization', '@negative'] }, async ({ alice, bob }) => {
    const aliceReservation = await alice.createReservationOrFail(EVENT.id, 2);

    const response = await bob.cancelReservation(aliceReservation.id);

    expect(response.status()).toBe(403);
    // The reservation must remain active for its owner.
    const saved = await (await alice.getReservation(aliceReservation.id)).json();
    expect(saved.status).toBe('pending_payment');
  });

  test('TS21 - a user cannot read another user reservation', { tag: ['@TS21', '@authorization', '@negative'] }, async ({ alice, bob }) => {
    const aliceReservation = await alice.createReservationOrFail(EVENT.id, 2);

    const response = await bob.getReservation(aliceReservation.id);

    expect(response.status()).toBe(403);
  });

  test('TS21 - the reservations list only shows the user own reservations', { tag: ['@TS21', '@authorization'] }, async ({ alice, bob }) => {
    await alice.createReservationOrFail(EVENT.id, 1);
    await bob.createReservationOrFail(EVENT.id, 2);

    const aliceList = await (await alice.listReservations()).json();
    const bobList = await (await bob.listReservations()).json();

    expect(aliceList).toHaveLength(1);
    expect(bobList).toHaveLength(1);
    expect(aliceList[0].userId).not.toBe(bobList[0].userId);
  });

  test('cannot cancel the same reservation twice', { tag: '@negative' }, async ({ alice }) => {
    const reservation = await alice.createReservationOrFail(EVENT.id, 2);
    await alice.cancelReservation(reservation.id);
    const availableAfterFirstCancel = await alice.getAvailableTickets(EVENT.id);

    const response = await alice.cancelReservation(reservation.id);

    expect(response.status()).toBe(409);
    // Tickets must not be returned twice.
    expect(await alice.getAvailableTickets(EVENT.id)).toBe(availableAfterFirstCancel);
  });

  test('returns 404 when the reservation does not exist', { tag: '@negative' }, async ({ alice }) => {
    const response = await alice.cancelReservation(9999);

    expect(response.status()).toBe(404);
  });

  test('requires authentication', { tag: ['@auth', '@negative'] }, async ({ alice, anonymous }) => {
    const reservation = await alice.createReservationOrFail(EVENT.id, 1);

    const response = await anonymous.cancelReservation(reservation.id);

    expect(response.status()).toBe(401);
  });
});
