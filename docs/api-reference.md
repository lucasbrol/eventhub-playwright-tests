# EventHub API — Reference

Base URL (local): `http://localhost:3000`

Protected endpoints need the header `Authorization: Bearer <token>`. Get a token from `POST /api/auth/login`.

> The EventHub API is a **demo application** written for this test project (`app/server.js`).
> Data is kept in memory and resets every time the server restarts or `POST /api/test/reset` is called.

## Status code convention

| Code | Meaning in EventHub | Example |
| ---- | ------------------- | ------- |
| `200 OK` | Request succeeded and returns data | `GET /api/events` |
| `201 Created` | Reservation created | `POST /api/reservations` |
| `204 No Content` | Succeeded, nothing to return | `DELETE /api/reservations/1` |
| `400 Bad Request` | Malformed request: missing field, wrong data type, invalid id/date format | `quantity: "2"` |
| `401 Unauthorized` | No token, or invalid token | Reservation without login |
| `402 Payment Required` | Card declined by the issuer | Card `4000000000000002` |
| `403 Forbidden` | Logged in, but the resource belongs to another user | Bob cancels Alice's reservation |
| `404 Not Found` | Resource does not exist | `GET /api/events/9999` |
| `409 Conflict` | Valid request, but the current state does not allow it | Sold-out event, cancelling twice |
| `422 Unprocessable Content` | Well-formed request that breaks a business rule | `quantity: 7`, invalid card data |

## Endpoints

### Auth

| Method | Endpoint | Auth | Body | Success |
| ------ | -------- | ---- | ---- | ------- |
| POST | `/api/auth/login` | — | `{ "username": "alice", "password": "alice123" }` | `200` `{ token, user }` |

Test users: `alice / alice123` and `bob / bob123` (fictional, demo only).

### Events (REQ-01, REQ-02)

| Method | Endpoint | Auth | Notes |
| ------ | -------- | ---- | ----- |
| GET | `/api/events` | — | Query params (all optional, combined with AND): `name` (partial, case-insensitive), `category`, `date` (`YYYY-MM-DD`), `location` |
| GET | `/api/events/:id` | — | `404` if the event does not exist, `400` if the id is not a number |

### Reservations (REQ-03, REQ-04, REQ-05)

| Method | Endpoint | Auth | Body / Notes |
| ------ | -------- | ---- | ------------ |
| POST | `/api/reservations` | ✔ | `{ "eventId": 1, "quantity": 2 }` — quantity must be an integer from 1 to 6. Creates the reservation with `status: "pending_payment"` and holds the tickets. |
| GET | `/api/reservations` | ✔ | Lists only the logged-in user's reservations |
| GET | `/api/reservations/:id` | ✔ | `403` for another user's reservation |
| DELETE | `/api/reservations/:id` | ✔ | Cancels the reservation (`status: "cancelled"`) and returns the tickets to the event. `403` for another user's reservation, `409` if already cancelled |

Example response (`201 Created`):

```json
{
  "id": 1,
  "userId": 1,
  "eventId": 1,
  "quantity": 2,
  "totalPrice": 300,
  "status": "pending_payment",
  "confirmationCode": null,
  "createdAt": "2026-11-26T17:00:00.000Z",
  "eventName": "Rock Festival"
}
```

### Payment (REQ-06, REQ-07)

| Method | Endpoint | Auth | Body |
| ------ | -------- | ---- | ---- |
| POST | `/api/reservations/:id/payment` | ✔ | `{ "cardHolder": "Alice Tester", "cardNumber": "4111111111111111", "expiry": "12/30", "cvv": "123" }` |

Validation rules:

- `cardHolder`: not empty
- `cardNumber`: exactly 16 digits and passes the Luhn check
- `expiry`: `MM/YY`, month 01–12, not expired
- `cvv`: exactly 3 digits

Results:

- Valid data → `200`, `status: "confirmed"` and a `confirmationCode` like `EVH-1A2B3C`
- Invalid data → `422` with a `details` array (one item per invalid field); the reservation stays `pending_payment`
- Card `4000000000000002` → `402` (declined); the reservation stays `pending_payment`
- Reservation already confirmed or cancelled → `409`

### Test support

| Method | Endpoint | Notes |
| ------ | -------- | ----- |
| GET | `/api/health` | `{ status: "ok", activeBugs: [] }` |
| POST | `/api/test/reset` | Restores the seed data. **Test-only** endpoint; a real production API would not expose it. |
