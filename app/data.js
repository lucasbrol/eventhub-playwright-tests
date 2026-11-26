// Seed data for the EventHub demo application.
// Every call to /api/test/reset restores this exact state,
// so each automated test starts from the same, known data.

const EVENTS = [
  { id: 1, name: 'Rock Festival', category: 'Music', date: '2026-12-12', location: 'São Paulo', price: 150, availableTickets: 100 },
  { id: 2, name: 'Jazz Night', category: 'Music', date: '2026-12-20', location: 'Belo Horizonte', price: 90, availableTickets: 40 },
  { id: 3, name: 'Tech Conference 2027', category: 'Technology', date: '2027-01-15', location: 'Rio de Janeiro', price: 300, availableTickets: 250 },
  { id: 4, name: 'Stand-up Comedy Show', category: 'Comedy', date: '2026-12-12', location: 'Rio de Janeiro', price: 70, availableTickets: 60 },
  { id: 5, name: 'Marathon Expo', category: 'Sports', date: '2027-02-01', location: 'São Paulo', price: 50, availableTickets: 200 },
  // Sold out: used to test that unavailable tickets cannot be reserved (TS09)
  { id: 6, name: 'Classical Orchestra Concert', category: 'Music', date: '2027-01-15', location: 'Rio de Janeiro', price: 120, availableTickets: 0 },
  // Only 3 tickets left: used to test availability limits
  { id: 7, name: 'Startup Pitch Day', category: 'Technology', date: '2026-12-20', location: 'Belo Horizonte', price: 40, availableTickets: 3 },
  { id: 8, name: 'Rock Legends Tribute', category: 'Music', date: '2027-02-01', location: 'Belo Horizonte', price: 110, availableTickets: 80 },
];

// Fictional test users. These credentials only exist in this demo app.
const USERS = [
  { id: 1, username: 'alice', password: 'alice123', name: 'Alice Tester' },
  { id: 2, username: 'bob', password: 'bob123', name: 'Bob Tester' },
];

module.exports = { EVENTS, USERS };
