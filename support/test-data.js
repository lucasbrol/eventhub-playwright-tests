// Central place for test data. Tests import from here instead of repeating
// magic values, so a change in the seed data only needs to be updated once.

const USERS = {
  alice: { username: 'alice', password: 'alice123' },
  bob: { username: 'bob', password: 'bob123' },
};

const EVENTS = {
  rockFestival: { id: 1, name: 'Rock Festival', availableTickets: 100, price: 150 },
  jazzNight: { id: 2, name: 'Jazz Night' },
  techConference: { id: 3, name: 'Tech Conference 2027' },
  soldOut: { id: 6, name: 'Classical Orchestra Concert', availableTickets: 0 },
  almostSoldOut: { id: 7, name: 'Startup Pitch Day', availableTickets: 3 },
  nonExistentId: 9999,
};

const TICKET_LIMITS = { min: 1, max: 6 };

// Payment test data. 4111 1111 1111 1111 is a widely published test card number.
const PAYMENT = {
  valid: { cardHolder: 'Alice Tester', cardNumber: '4111111111111111', expiry: '12/30', cvv: '123' },
  declined: { cardHolder: 'Alice Tester', cardNumber: '4000000000000002', expiry: '12/30', cvv: '123' },
};

// Each entry breaks exactly one payment rule, so a failure points to one cause.
const INVALID_PAYMENTS = [
  { title: 'card number with 15 digits', change: { cardNumber: '411111111111111' }, field: 'cardNumber' },
  { title: 'card number with letters', change: { cardNumber: '4111abcd11111111' }, field: 'cardNumber' },
  { title: 'card number failing the Luhn check', change: { cardNumber: '4111111111111112' }, field: 'cardNumber' },
  { title: 'expired card', change: { expiry: '01/20' }, field: 'expiry' },
  { title: 'invalid expiry month', change: { expiry: '13/30' }, field: 'expiry' },
  { title: 'CVV with 2 digits', change: { cvv: '12' }, field: 'cvv' },
  { title: 'empty card holder', change: { cardHolder: '   ' }, field: 'cardHolder' },
];

module.exports = { USERS, EVENTS, TICKET_LIMITS, PAYMENT, INVALID_PAYMENTS };
