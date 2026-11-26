// REQ-01 Event Search and REQ-02 Event Filters.
const { test, expect } = require('../../support/fixtures');
const { EVENTS } = require('../../support/test-data');

test.describe('Events API - contract', () => {
  test('GET /api/events returns every event with the expected fields and types', async ({ anonymous }) => {
    const response = await anonymous.searchEvents();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');

    const events = await response.json();
    expect(events.length).toBeGreaterThan(0);

    for (const event of events) {
      expect(event).toEqual({
        id: expect.any(Number),
        name: expect.any(String),
        category: expect.any(String),
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        location: expect.any(String),
        price: expect.any(Number),
        availableTickets: expect.any(Number),
      });
      expect(event.name.trim()).not.toBe('');
      expect(event.availableTickets).toBeGreaterThanOrEqual(0);
    }
  });

  test('event IDs are unique', async ({ anonymous }) => {
    const events = await (await anonymous.searchEvents()).json();
    const ids = events.map((event) => event.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  test('GET /api/events/:id returns one event', async ({ anonymous }) => {
    const response = await anonymous.getEvent(EVENTS.rockFestival.id);

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ id: EVENTS.rockFestival.id, name: EVENTS.rockFestival.name });
  });

  test('GET /api/events/:id returns 404 for an event that does not exist', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.getEvent(EVENTS.nonExistentId);

    expect(response.status()).toBe(404);
    expect((await response.json()).error).toBe('Event not found');
  });

  test('GET /api/events/:id returns 400 for a non-numeric id', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.getEvent('abc');

    expect(response.status()).toBe(400);
  });
});

test.describe('Events API - search (REQ-01)', { tag: '@REQ-01' }, () => {
  test('TS01 - finds an event by its exact name', { tag: '@TS01' }, async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ name: 'Rock Festival' });

    expect(response.status()).toBe(200);
    const names = (await response.json()).map((event) => event.name);
    expect(names).toContain('Rock Festival');
  });

  test('TS02 - returns only relevant events (partial, case-insensitive match)', { tag: '@TS02' }, async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ name: 'rOcK' });

    const events = await response.json();
    expect(events.map((event) => event.name).sort()).toEqual(['Rock Festival', 'Rock Legends Tribute']);
    for (const event of events) {
      expect(event.name.toLowerCase()).toContain('rock');
    }
  });

  test('returns an empty list (not an error) when nothing matches', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ name: 'Event that does not exist' });

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual([]);
  });
});

test.describe('Events API - filters (REQ-02)', { tag: '@REQ-02' }, () => {
  // Data-driven test: the same check runs once for each filter.
  const filters = [
    { id: 'TS03', field: 'category', value: 'Music' },
    { id: 'TS04', field: 'date', value: '2026-12-12' },
    { id: 'TS05', field: 'location', value: 'Rio de Janeiro' },
  ];

  for (const { id, field, value } of filters) {
    test(`${id} - filter by ${field} returns only matching events`, { tag: `@${id}` }, async ({ anonymous }) => {
      const response = await anonymous.searchEvents({ [field]: value });

      expect(response.status()).toBe(200);
      const events = await response.json();
      expect(events.length).toBeGreaterThan(0);
      for (const event of events) {
        expect(event[field]).toBe(value);
      }
    });
  }

  test('combined filters must ALL match (category + location)', async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ category: 'Music', location: 'Belo Horizonte' });

    const names = (await response.json()).map((event) => event.name).sort();
    expect(names).toEqual(['Jazz Night', 'Rock Legends Tribute']);
  });

  test('a date with no events returns an empty list', async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ date: '2030-01-01' });

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  test('rejects a date in the wrong format with 400', { tag: '@negative' }, async ({ anonymous }) => {
    const response = await anonymous.searchEvents({ date: '12/12/2026' });

    expect(response.status()).toBe(400);
    expect(await response.json()).toMatchObject({ field: 'date' });
  });
});
