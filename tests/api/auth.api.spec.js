// Authentication: who is allowed to call the protected endpoints.
const { test, expect } = require('../../support/fixtures');
const { USERS, EVENTS } = require('../../support/test-data');

test.describe('Authentication API', { tag: '@auth' }, () => {
  test('returns a token for valid credentials', async ({ anonymous }) => {
    const response = await anonymous.login(USERS.alice);

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.token).toEqual(expect.any(String));
    expect(body.token.length).toBeGreaterThan(20);
    expect(body.user).toMatchObject({ username: 'alice' });
    // The password must never be returned by the API.
    expect(body.user).not.toHaveProperty('password');
  });

  test('rejects an invalid password with 401', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.login({ username: 'alice', password: 'wrong-password' });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: 'Invalid username or password' });
  });

  test('rejects an unknown user with the same message (does not reveal which users exist)', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.login({ username: 'not-a-user', password: 'alice123' });

    expect(response.status()).toBe(401);
    expect((await response.json()).error).toBe('Invalid username or password');
  });

  test('blocks reservations without a token', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.createReservation({ eventId: EVENTS.rockFestival.id, quantity: 1 });

    expect(response.status()).toBe(401);
    expect((await response.json()).error).toBe('Authentication required');
  });

  test('blocks reservations with an invalid token', { tag: '@negative' }, async ({ anonymous }) => {
    anonymous.token = 'this-token-does-not-exist';

    const response = await anonymous.createReservation({ eventId: EVENTS.rockFestival.id, quantity: 1 });

    expect(response.status()).toBe(401);
    expect((await response.json()).error).toBe('Invalid or expired token');
  });

  test('a rejected reservation (401) does not change ticket availability', { tag: '@negative' }, async ({ anonymous }) => {
    const before = await anonymous.getAvailableTickets(EVENTS.rockFestival.id);

    await anonymous.createReservation({ eventId: EVENTS.rockFestival.id, quantity: 2 });

    expect(await anonymous.getAvailableTickets(EVENTS.rockFestival.id)).toBe(before);
  });
});
