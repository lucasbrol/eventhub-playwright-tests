// EventHub demo application (System Under Test).
//
// A small Express server that implements the EventHub requirements (REQ-01 to REQ-07)
// as a REST API plus a simple web UI. It exists only so the Playwright tests have a
// real application to run against. Data lives in memory and is reset between tests.
//
// "Bug mode": set EVENTHUB_BUGS=BUG-001,BUG-002 (or EVENTHUB_BUGS=all) to re-introduce
// the defects found during manual testing. The automated suite is expected to catch them.

const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const { EVENTS, USERS } = require('./data');

const PORT = Number(process.env.PORT) || 3000;
const MIN_TICKETS = 1;
const MAX_TICKETS = 6;
const DECLINED_CARD = '4000000000000002';

const activeBugs = (process.env.EVENTHUB_BUGS || '')
  .split(',')
  .map((bug) => bug.trim().toUpperCase())
  .filter(Boolean);
const hasBug = (id) => activeBugs.includes('ALL') || activeBugs.includes(id);

// ---------------------------------------------------------------------------
// In-memory state
// ---------------------------------------------------------------------------
let state;

function resetState() {
  state = {
    events: EVENTS.map((event) => ({ ...event })),
    reservations: [],
    sessions: new Map(), // token -> userId
    nextReservationId: 1,
  };
}
resetState();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const sendError = (res, status, error, extra = {}) => res.status(status).json({ error, ...extra });

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

function parseId(raw) {
  return /^\d+$/.test(raw) ? Number(raw) : null;
}

function findEvent(id) {
  return state.events.find((event) => event.id === id);
}

function toPublicReservation(reservation) {
  const event = findEvent(reservation.eventId);
  return { ...reservation, eventName: event ? event.name : null };
}

function passesLuhn(cardNumber) {
  let sum = 0;
  let double = false;
  for (let i = cardNumber.length - 1; i >= 0; i -= 1) {
    let digit = Number(cardNumber[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function validatePayment(body) {
  const details = [];
  const { cardHolder, cardNumber, expiry, cvv } = body || {};

  if (typeof cardHolder !== 'string' || cardHolder.trim() === '') {
    details.push({ field: 'cardHolder', message: 'Card holder name is required' });
  }

  if (typeof cardNumber !== 'string' || !/^\d{16}$/.test(cardNumber)) {
    details.push({ field: 'cardNumber', message: 'Card number must have exactly 16 digits' });
  } else if (!passesLuhn(cardNumber)) {
    details.push({ field: 'cardNumber', message: 'Card number is not valid' });
  }

  const expiryMatch = typeof expiry === 'string' ? expiry.match(/^(\d{2})\/(\d{2})$/) : null;
  if (!expiryMatch) {
    details.push({ field: 'expiry', message: 'Expiry date must use the MM/YY format' });
  } else {
    const month = Number(expiryMatch[1]);
    const year = 2000 + Number(expiryMatch[2]);
    if (month < 1 || month > 12) {
      details.push({ field: 'expiry', message: 'Expiry month must be between 01 and 12' });
    } else {
      const firstDayAfterExpiry = new Date(year, month, 1);
      if (firstDayAfterExpiry <= new Date()) {
        details.push({ field: 'expiry', message: 'Card is expired' });
      }
    }
  }

  if (typeof cvv !== 'string' || !/^\d{3}$/.test(cvv)) {
    details.push({ field: 'cvv', message: 'CVV must have exactly 3 digits' });
  }

  return details;
}

function generateConfirmationCode() {
  return `EVH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer (.+)$/);
  if (!match) return sendError(res, 401, 'Authentication required');

  const userId = state.sessions.get(match[1]);
  if (!userId) return sendError(res, 401, 'Invalid or expired token');

  req.user = USERS.find((user) => user.id === userId);
  return next();
}

// Loads the reservation from :id and checks that it belongs to the logged-in user.
function loadOwnReservation(req, res, next) {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'Reservation id must be a positive integer');

  const reservation = state.reservations.find((item) => item.id === id);
  if (!reservation) return sendError(res, 404, 'Reservation not found');
  if (reservation.userId !== req.user.id) {
    return sendError(res, 403, 'You can only access your own reservations');
  }

  req.reservation = reservation;
  return next();
}

// --- Health & test support -------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', activeBugs });
});

// Test-only endpoint: restores the seed data. A real product would never expose this
// in production; test environments often have similar hooks or database seed scripts.
app.post('/api/test/reset', (req, res) => {
  resetState();
  res.status(204).end();
});

// --- Auth ------------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = USERS.find((item) => item.username === username && item.password === password);
  if (!user) return sendError(res, 401, 'Invalid username or password');

  const token = crypto.randomBytes(24).toString('hex');
  state.sessions.set(token, user.id);
  return res.json({ token, user: { id: user.id, username: user.username, name: user.name } });
});

// --- Events (REQ-01, REQ-02) -------------------------------------------------
app.get('/api/events', (req, res) => {
  const { name, category, date, location } = req.query;

  if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return sendError(res, 400, 'Date filter must use the YYYY-MM-DD format', { field: 'date' });
  }

  const sameText = (a, b) => a.toLowerCase() === String(b).trim().toLowerCase();

  const results = state.events.filter((event) => {
    if (name && !event.name.toLowerCase().includes(String(name).trim().toLowerCase())) return false;
    if (category && !sameText(event.category, category)) return false;
    if (date && event.date !== date) return false;
    if (location && !sameText(event.location, location)) return false;
    return true;
  });

  return res.json(results);
});

app.get('/api/events/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'Event id must be a positive integer');

  const event = findEvent(id);
  if (!event) return sendError(res, 404, 'Event not found');
  return res.json(event);
});

// --- Reservations (REQ-03, REQ-04, REQ-05) -----------------------------------
app.get('/api/reservations', requireAuth, (req, res) => {
  const own = state.reservations.filter((item) => item.userId === req.user.id);
  res.json(own.map(toPublicReservation));
});

app.get('/api/reservations/:id', requireAuth, loadOwnReservation, (req, res) => {
  res.json(toPublicReservation(req.reservation));
});

app.post('/api/reservations', requireAuth, (req, res) => {
  const { eventId, quantity } = req.body || {};

  // 400 Bad Request: the request itself is malformed (missing field / wrong type).
  if (!isPositiveInteger(eventId)) {
    return sendError(res, 400, 'eventId must be a positive integer', { field: 'eventId' });
  }
  if (!Number.isInteger(quantity)) {
    return sendError(res, 400, 'quantity must be an integer', { field: 'quantity' });
  }

  // 422 Unprocessable Content: well-formed request that breaks a business rule (REQ-03).
  const maxAllowed = hasBug('BUG-001') ? MAX_TICKETS + 1 : MAX_TICKETS; // BUG-001: off-by-one
  if (quantity < MIN_TICKETS || quantity > maxAllowed) {
    return sendError(res, 422, `quantity must be between ${MIN_TICKETS} and ${MAX_TICKETS}`, { field: 'quantity' });
  }

  const event = findEvent(eventId);
  if (!event) return sendError(res, 404, 'Event not found');

  // 409 Conflict: valid request, but the current state of the event does not allow it (REQ-04).
  if (event.availableTickets === 0) {
    return sendError(res, 409, 'Event is sold out', { availableTickets: 0 });
  }
  if (quantity > event.availableTickets) {
    return sendError(res, 409, 'Not enough tickets available', { availableTickets: event.availableTickets });
  }

  event.availableTickets -= quantity;
  const reservation = {
    id: state.nextReservationId,
    userId: req.user.id,
    eventId,
    quantity,
    totalPrice: quantity * event.price,
    status: 'pending_payment',
    confirmationCode: null,
    createdAt: new Date().toISOString(),
  };
  state.nextReservationId += 1;
  state.reservations.push(reservation);

  return res.status(201).json(toPublicReservation(reservation));
});

app.delete('/api/reservations/:id', requireAuth, loadOwnReservation, (req, res) => {
  const { reservation } = req;
  if (reservation.status === 'cancelled') {
    return sendError(res, 409, 'Reservation is already cancelled');
  }

  reservation.status = 'cancelled';
  findEvent(reservation.eventId).availableTickets += reservation.quantity;
  return res.status(204).end();
});

// --- Payment (REQ-06, REQ-07) ------------------------------------------------
app.post('/api/reservations/:id/payment', requireAuth, loadOwnReservation, (req, res) => {
  const { reservation } = req;
  if (reservation.status !== 'pending_payment') {
    return sendError(res, 409, `Reservation cannot be paid because it is ${reservation.status}`);
  }

  // BUG-002: invalid payment information (wrong card number, expired card...) is not rejected.
  if (!hasBug('BUG-002')) {
    const details = validatePayment(req.body);
    if (details.length > 0) {
      return sendError(res, 422, 'Invalid payment information', { details });
    }
  }
  if (req.body && req.body.cardNumber === DECLINED_CARD) {
    return sendError(res, 402, 'Payment declined by the card issuer');
  }

  reservation.status = 'confirmed';
  reservation.confirmationCode = generateConfirmationCode();
  return res.json(toPublicReservation(reservation));
});

// --- Fallbacks -------------------------------------------------------------
app.use('/api', (req, res) => sendError(res, 404, 'Endpoint not found'));

// Malformed JSON bodies -> 400 with a JSON error instead of an HTML page.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'Malformed JSON body');
  console.error(err);
  return sendError(res, 500, 'Internal server error');
});

app.listen(PORT, () => {
  const bugInfo = activeBugs.length ? ` (bug mode: ${activeBugs.join(', ')})` : '';
  console.log(`EventHub running at http://localhost:${PORT}${bugInfo}`);
});
