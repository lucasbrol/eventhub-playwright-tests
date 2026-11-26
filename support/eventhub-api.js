// Small client for the EventHub API.
//
// Every method returns the raw Playwright APIResponse. The client only builds the
// request (URL, headers, body); the test decides what to assert. That keeps the
// assertions visible inside each test, like the "Tests" tab in Postman.

class EventHubApi {
  /**
   * @param {import('@playwright/test').APIRequestContext} request
   */
  constructor(request) {
    this.request = request;
    this.token = null;
  }

  authHeaders() {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  // --- Auth ---
  async login(user) {
    const response = await this.request.post('/api/auth/login', { data: user });
    if (response.ok()) {
      this.token = (await response.json()).token;
    }
    return response;
  }

  // --- Events ---
  searchEvents(filters = {}) {
    return this.request.get('/api/events', { params: filters });
  }

  getEvent(id) {
    return this.request.get(`/api/events/${id}`);
  }

  async getAvailableTickets(eventId) {
    const response = await this.getEvent(eventId);
    return (await response.json()).availableTickets;
  }

  // --- Reservations ---
  createReservation(body) {
    return this.request.post('/api/reservations', { data: body, headers: this.authHeaders() });
  }

  listReservations() {
    return this.request.get('/api/reservations', { headers: this.authHeaders() });
  }

  getReservation(id) {
    return this.request.get(`/api/reservations/${id}`, { headers: this.authHeaders() });
  }

  cancelReservation(id) {
    return this.request.delete(`/api/reservations/${id}`, { headers: this.authHeaders() });
  }

  payReservation(id, payment) {
    return this.request.post(`/api/reservations/${id}/payment`, { data: payment, headers: this.authHeaders() });
  }

  // --- Shortcut used to prepare test data (the "Given" part of a test) ---
  async createReservationOrFail(eventId, quantity) {
    const response = await this.createReservation({ eventId, quantity });
    if (response.status() !== 201) {
      throw new Error(`Test setup failed: expected 201, got ${response.status()} - ${await response.text()}`);
    }
    return response.json();
  }
}

module.exports = { EventHubApi };
