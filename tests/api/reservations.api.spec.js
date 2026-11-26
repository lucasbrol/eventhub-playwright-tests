// REQ-03 Ticket Quantity and REQ-04 Ticket Reservation.
//
// Status code convention used by the EventHub API:
//   201 Created              -> reservation created
//   400 Bad Request          -> malformed request (missing field, wrong data type)
//   404 Not Found            -> the event does not exist
//   409 Conflict             -> valid request, but the event does not have enough tickets
//   422 Unprocessable Content-> well-formed request that breaks a business rule (1 to 6 tickets)
const { test, expect } = require('../../support/fixtures');
const { EVENTS, TICKET_LIMITS } = require('../../support/test-data');

const EVENT = EVENTS.rockFestival;

test.describe('Reservations API - ticket quantity (REQ-03)', { tag: '@REQ-03' }, () => {
  // Boundary Value Analysis: the valid partition is 1..6.
  // We test both boundaries (1 and 6) and one value inside the partition (3).
  for (const quantity of [TICKET_LIMITS.min, 3, TICKET_LIMITS.max]) {
    test(`TS06 - accepts ${quantity} ticket(s)`, { tag: '@TS06' }, async ({ alice }) => {
      const response = await alice.createReservation({ eventId: EVENT.id, quantity });

      expect(response.status()).toBe(201);
      expect(await response.json()).toMatchObject({
        id: expect.any(Number),
        eventId: EVENT.id,
        quantity,
        status: 'pending_payment',
        totalPrice: quantity * EVENT.price,
        confirmationCode: null,
      });
    });
  }

  // Just outside the boundaries: 7 (above max, TS07 / BUG-001), 0 (below min) and a negative value.
  const outOfRange = [
    { quantity: TICKET_LIMITS.max + 1, title: 'TS07 - rejects 7 tickets (above the maximum)', tags: ['@TS07', '@BUG-001'] },
    { quantity: TICKET_LIMITS.min - 1, title: 'rejects 0 tickets (below the minimum)', tags: [] },
    { quantity: -1, title: 'rejects a negative quantity', tags: [] },
  ];
  for (const { quantity, title, tags } of outOfRange) {
    test(`${title} with 422`, { tag: ['@negative', ...tags] }, async ({ alice }) => {
      const response = await alice.createReservation({ eventId: EVENT.id, quantity });

      expect(response.status()).toBe(422);
      expect(await response.json()).toMatchObject({ field: 'quantity', error: 'quantity must be between 1 and 6' });
    });
  }

  test('TS07 - a rejected quantity does not reserve any ticket', { tag: ['@TS07', '@negative', '@BUG-001'] }, async ({ alice }) => {
    const before = await alice.getAvailableTickets(EVENT.id);

    await alice.createReservation({ eventId: EVENT.id, quantity: 7 });

    expect(await alice.getAvailableTickets(EVENT.id)).toBe(before);
    expect(await (await alice.listReservations()).json()).toEqual([]);
  });

  // Wrong data types must be rejected as malformed requests (400), not converted silently.
  const invalidQuantities = [
    { title: 'a string', quantity: '2' },
    { title: 'a decimal number', quantity: 2.5 },
    { title: 'null', quantity: null },
    { title: 'missing', quantity: undefined },
  ];
  for (const { title, quantity } of invalidQuantities) {
    test(`rejects quantity as ${title} with 400`, { tag: '@negative' }, async ({ alice }) => {
      const response = await alice.createReservation({ eventId: EVENT.id, quantity });

      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({ field: 'quantity' });
    });
  }
});

test.describe('Reservations API - availability (REQ-04)', { tag: '@REQ-04' }, () => {
  test('TS08 - reserving tickets decreases the available tickets', { tag: '@TS08' }, async ({ alice }) => {
    const before = await alice.getAvailableTickets(EVENT.id);

    const response = await alice.createReservation({ eventId: EVENT.id, quantity: 4 });

    expect(response.status()).toBe(201);
    expect(await alice.getAvailableTickets(EVENT.id)).toBe(before - 4);
  });

  test('TS08 - the new reservation appears in the user reservations', { tag: '@TS08' }, async ({ alice }) => {
    const created = await alice.createReservationOrFail(EVENT.id, 2);

    const reservations = await (await alice.listReservations()).json();

    expect(reservations).toHaveLength(1);
    expect(reservations[0]).toMatchObject({ id: created.id, eventName: EVENT.name, quantity: 2 });
  });

  test('TS09 - cannot reserve tickets for a sold-out event', { tag: ['@TS09', '@negative'] }, async ({ alice }) => {
    const response = await alice.createReservation({ eventId: EVENTS.soldOut.id, quantity: 1 });

    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({ error: 'Event is sold out', availableTickets: 0 });
  });

  test('TS09 - cannot reserve more tickets than are available', { tag: ['@TS09', '@negative'] }, async ({ alice }) => {
    const { id, availableTickets } = EVENTS.almostSoldOut; // 3 tickets left

    const response = await alice.createReservation({ eventId: id, quantity: availableTickets + 1 });

    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({ availableTickets });
    expect(await alice.getAvailableTickets(id)).toBe(availableTickets);
  });

  test('can reserve exactly the last available tickets', async ({ alice }) => {
    const { id, availableTickets } = EVENTS.almostSoldOut;

    const response = await alice.createReservation({ eventId: id, quantity: availableTickets });

    expect(response.status()).toBe(201);
    expect(await alice.getAvailableTickets(id)).toBe(0);
  });

  test('returns 404 for an event that does not exist', { tag: '@negative' }, async ({ alice }) => {
    const response = await alice.createReservation({ eventId: EVENTS.nonExistentId, quantity: 1 });

    expect(response.status()).toBe(404);
    expect((await response.json()).error).toBe('Event not found');
  });

  test('returns 400 when eventId is not a number', { tag: '@negative' }, async ({ alice }) => {
    const response = await alice.createReservation({ eventId: 'abc', quantity: 1 });

    expect(response.status()).toBe(400);
    expect(await response.json()).toMatchObject({ field: 'eventId' });
  });
});
