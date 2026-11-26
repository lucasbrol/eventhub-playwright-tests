// EventHub web UI — a tiny single-page app with hash routing (#/...).
// It talks to the EventHub REST API and shows the API error messages to the user.

const TOKEN_KEY = 'eventhub.token';
const USER_KEY = 'eventhub.user';
const appEl = document.getElementById('app');

const STATUS_LABELS = {
  pending_payment: 'Pending payment',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

async function api(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = response.status === 204 ? null : await response.json();

  if (response.status === 401 && token) {
    // Token expired or invalid: force a new login.
    logout(false);
  }
  return { ok: response.ok, status: response.status, data };
}

function errorMessage(result) {
  if (result.data && result.data.details) {
    return `${result.data.error}: ${result.data.details.map((d) => d.message).join('; ')}`;
  }
  return (result.data && result.data.error) || 'Something went wrong';
}

function alertHtml(message, kind = 'error') {
  return `<div class="alert ${kind}" role="alert">${escapeHtml(message)}</div>`;
}

function navigate(hash) {
  window.location.hash = hash;
}

function requireLogin() {
  if (getToken()) return true;
  navigate(`#/login?next=${encodeURIComponent(window.location.hash)}`);
  return false;
}

function logout(redirect = true) {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  renderUserArea();
  if (redirect) navigate('#/');
}

function renderUserArea() {
  const area = document.getElementById('user-area');
  const user = getUser();
  if (user) {
    area.innerHTML = `<span data-testid="logged-user">Hi, ${escapeHtml(user.username)}</span>
      <button class="secondary" id="logout-btn">Log out</button>`;
    document.getElementById('logout-btn').addEventListener('click', () => logout());
  } else {
    area.innerHTML = '<a href="#/login">Log in</a>';
  }
}

function eventMeta(event) {
  return `${escapeHtml(event.category)} · ${escapeHtml(event.date)} · ${escapeHtml(event.location)}`;
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
async function renderLogin(params) {
  appEl.innerHTML = `
    <h1>Log in</h1>
    <form id="login-form" class="form-grid card">
      <div><label for="username">Username</label><input id="username" autocomplete="username" required /></div>
      <div><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required /></div>
      <div id="login-feedback"></div>
      <button type="submit">Log in</button>
    </form>`;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const result = await api('POST', '/api/auth/login', {
      username: document.getElementById('username').value,
      password: document.getElementById('password').value,
    });
    if (!result.ok) {
      document.getElementById('login-feedback').innerHTML = alertHtml(errorMessage(result));
      return;
    }
    localStorage.setItem(TOKEN_KEY, result.data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(result.data.user));
    renderUserArea();
    navigate(params.get('next') || '#/');
  });
}

async function renderEvents() {
  const all = await api('GET', '/api/events');
  const categories = [...new Set(all.data.map((e) => e.category))].sort();
  const locations = [...new Set(all.data.map((e) => e.location))].sort();
  const options = (values) => values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');

  appEl.innerHTML = `
    <h1>Find events</h1>
    <form id="search-form" class="card filters" role="search">
      <div><label for="search-name">Event name</label><input id="search-name" type="search" placeholder="e.g. Rock" /></div>
      <div><label for="filter-category">Category</label><select id="filter-category"><option value="">All categories</option>${options(categories)}</select></div>
      <div><label for="filter-date">Date</label><input id="filter-date" type="date" /></div>
      <div><label for="filter-location">Location</label><select id="filter-location"><option value="">All locations</option>${options(locations)}</select></div>
      <div><button type="submit">Search</button> <button type="button" class="secondary" id="clear-filters">Clear</button></div>
    </form>
    <p id="results-count" aria-live="polite"></p>
    <section id="results" aria-label="Search results"></section>`;

  const showResults = (events) => {
    document.getElementById('results-count').textContent = `${events.length} event(s) found`;
    document.getElementById('results').innerHTML = events.length
      ? events.map((event) => `
          <article class="card" data-testid="event-card">
            <h2>${escapeHtml(event.name)}</h2>
            <p class="event-meta">${eventMeta(event)}</p>
            <a href="#/events/${event.id}">View details</a>
          </article>`).join('')
      : '<p class="card">No events found</p>';
  };

  document.getElementById('search-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = new URLSearchParams();
    const name = document.getElementById('search-name').value.trim();
    const category = document.getElementById('filter-category').value;
    const date = document.getElementById('filter-date').value;
    const location = document.getElementById('filter-location').value;
    if (name) query.set('name', name);
    if (category) query.set('category', category);
    if (date) query.set('date', date);
    if (location) query.set('location', location);

    const result = await api('GET', `/api/events?${query}`);
    if (!result.ok) {
      document.getElementById('results').innerHTML = alertHtml(errorMessage(result));
      return;
    }
    showResults(result.data);
  });

  document.getElementById('clear-filters').addEventListener('click', () => {
    document.getElementById('search-form').reset();
    showResults(all.data);
  });

  showResults(all.data);
}

async function renderEventDetails(id) {
  const result = await api('GET', `/api/events/${id}`);
  if (!result.ok) {
    appEl.innerHTML = alertHtml(errorMessage(result));
    return;
  }
  const event = result.data;
  const soldOut = event.availableTickets === 0;

  appEl.innerHTML = `
    <article class="card">
      <h1>${escapeHtml(event.name)}</h1>
      <p class="event-meta">${eventMeta(event)}</p>
      <p>Price per ticket: R$ ${escapeHtml(event.price)}</p>
      <p>Available tickets: <strong data-testid="available-tickets">${escapeHtml(event.availableTickets)}</strong></p>
      ${soldOut ? '<p class="alert error">Sold out</p>' : ''}
      <form id="reserve-form" class="form-grid">
        <div>
          <label for="quantity">Number of tickets</label>
          <input id="quantity" type="number" value="1" ${soldOut ? 'disabled' : ''} />
          <small>You can reserve from 1 to 6 tickets.</small>
        </div>
        <div id="reserve-feedback"></div>
        <button type="submit" ${soldOut ? 'disabled' : ''}>Reserve</button>
      </form>
    </article>`;

  document.getElementById('reserve-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireLogin()) return;

    const raw = document.getElementById('quantity').value;
    const quantity = raw === '' ? null : Number(raw);
    const reservation = await api('POST', '/api/reservations', { eventId: event.id, quantity });
    if (!reservation.ok) {
      document.getElementById('reserve-feedback').innerHTML = alertHtml(errorMessage(reservation));
      return;
    }
    navigate(`#/reservations/${reservation.data.id}/payment`);
  });
}

async function renderPayment(id) {
  if (!requireLogin()) return;
  const result = await api('GET', `/api/reservations/${id}`);
  if (!result.ok) {
    appEl.innerHTML = alertHtml(errorMessage(result));
    return;
  }
  const reservation = result.data;

  appEl.innerHTML = `
    <h1>Payment</h1>
    <div class="card" data-testid="reservation-summary">
      <p><strong>${escapeHtml(reservation.eventName)}</strong></p>
      <p>${escapeHtml(reservation.quantity)} ticket(s) · Total: R$ ${escapeHtml(reservation.totalPrice)}</p>
    </div>
    <form id="payment-form" class="form-grid card">
      <div><label for="card-holder">Card holder</label><input id="card-holder" autocomplete="off" /></div>
      <div><label for="card-number">Card number</label><input id="card-number" inputmode="numeric" autocomplete="off" /></div>
      <div><label for="card-expiry">Expiry (MM/YY)</label><input id="card-expiry" autocomplete="off" /></div>
      <div><label for="card-cvv">CVV</label><input id="card-cvv" inputmode="numeric" autocomplete="off" /></div>
      <div id="payment-feedback"></div>
      <button type="submit">Pay now</button>
    </form>`;

  document.getElementById('payment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payment = await api('POST', `/api/reservations/${id}/payment`, {
      cardHolder: document.getElementById('card-holder').value,
      cardNumber: document.getElementById('card-number').value.replaceAll(' ', ''),
      expiry: document.getElementById('card-expiry').value,
      cvv: document.getElementById('card-cvv').value,
    });
    if (!payment.ok) {
      document.getElementById('payment-feedback').innerHTML = alertHtml(errorMessage(payment));
      return;
    }
    navigate(`#/reservations/${id}/confirmation`);
  });
}

async function renderConfirmation(id) {
  if (!requireLogin()) return;
  const result = await api('GET', `/api/reservations/${id}`);
  if (!result.ok) {
    appEl.innerHTML = alertHtml(errorMessage(result));
    return;
  }
  const reservation = result.data;
  if (reservation.status !== 'confirmed') {
    appEl.innerHTML = alertHtml('This reservation is not confirmed.');
    return;
  }

  appEl.innerHTML = `
    <section class="card">
      <h1>Reservation confirmed</h1>
      ${alertHtml('Your payment was approved.', 'success')}
      <p>Event: <strong>${escapeHtml(reservation.eventName)}</strong></p>
      <p>Tickets: ${escapeHtml(reservation.quantity)}</p>
      <p>Confirmation code: <strong data-testid="confirmation-code">${escapeHtml(reservation.confirmationCode)}</strong></p>
      <a href="#/reservations">Go to my reservations</a>
    </section>`;
}

async function renderReservations() {
  if (!requireLogin()) return;
  const result = await api('GET', '/api/reservations');
  if (!result.ok) {
    appEl.innerHTML = alertHtml(errorMessage(result));
    return;
  }

  const rows = result.data.map((r) => `
    <tr data-testid="reservation-row" data-reservation-id="${r.id}">
      <td>${escapeHtml(r.eventName)}</td>
      <td>${escapeHtml(r.quantity)}</td>
      <td class="status" data-testid="reservation-status">${escapeHtml(STATUS_LABELS[r.status] || r.status)}</td>
      <td>${r.status === 'cancelled' ? '' : `<button class="secondary" data-cancel="${r.id}">Cancel</button>`}</td>
    </tr>`).join('');

  appEl.innerHTML = `
    <h1>My reservations</h1>
    <div id="reservations-feedback"></div>
    ${result.data.length
      ? `<table><thead><tr><th>Event</th><th>Tickets</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p class="card">You have no reservations yet.</p>'}`;

  appEl.querySelectorAll('[data-cancel]').forEach((button) => {
    button.addEventListener('click', async () => {
      const cancel = await api('DELETE', `/api/reservations/${button.dataset.cancel}`);
      if (!cancel.ok) {
        document.getElementById('reservations-feedback').innerHTML = alertHtml(errorMessage(cancel));
        return;
      }
      await renderReservations();
      document.getElementById('reservations-feedback').innerHTML = alertHtml('Reservation cancelled', 'success');
    });
  });
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
async function router() {
  const [path, queryString] = (window.location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(queryString);
  let match;

  if (path === '/' || path === '') return renderEvents();
  if (path === '/login') return renderLogin(params);
  if (path === '/reservations') return renderReservations();
  if ((match = path.match(/^\/events\/(\w+)$/))) return renderEventDetails(match[1]);
  if ((match = path.match(/^\/reservations\/(\w+)\/payment$/))) return renderPayment(match[1]);
  if ((match = path.match(/^\/reservations\/(\w+)\/confirmation$/))) return renderConfirmation(match[1]);

  appEl.innerHTML = alertHtml('Page not found');
  return undefined;
}

window.addEventListener('hashchange', router);
renderUserArea();
router();
