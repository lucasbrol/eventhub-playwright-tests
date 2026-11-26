# EventHub — Playwright Test Automation

[![Playwright Tests](https://github.com/lucasbrol/eventhub-playwright-tests/actions/workflows/playwright.yml/badge.svg)](https://github.com/lucasbrol/eventhub-playwright-tests/actions/workflows/playwright.yml)

API and UI test automation with **Playwright** for **EventHub**, a fictional event discovery and ticket booking platform.

This project is the automation phase of my [EventHub manual QA project](https://github.com/lucasbrol/Eventhub-qa-project). The requirements (REQ-01 to REQ-07), test scenarios (TS01–TS21) and bugs (BUG-001, BUG-002) documented there are now covered by automated tests.

![EventHub search page](docs/images/eventhub-search.png)

## About the application under test

EventHub does not exist as a real product. To automate tests against real HTTP endpoints and a real browser, this repository includes a **small demo implementation** of EventHub (`app/`), built only to serve as the system under test:

- A REST API (Node.js + Express) that follows the documented requirements
- A simple web UI (HTML + JavaScript) on top of that API
- In-memory data that is reset before every test

It is not a production system. Its behavior is documented in the [API reference](docs/api-reference.md).

## What this project demonstrates

| Area | How |
| ---- | --- |
| API testing | Status codes, response body, JSON contract (fields and types), business rules, side effects (ticket availability) |
| UI testing | End-to-end flows in Chromium: search, filters, reservation, payment, confirmation, cancellation |
| Test design | Boundary Value Analysis (0, 1, 6, 7), Equivalence Partitioning, negative tests, authorization tests |
| Data-driven tests | One test definition runs for many inputs (quantities, invalid payment data, filters) |
| Page Object Model | Locators and page actions live in `pages/`, tests only describe behavior |
| Fixtures | Logged-in API clients, logged-in browser page, automatic data reset |
| Traceability | Every test is tagged with its requirement / scenario / bug ID ([matrix](docs/traceability-matrix.md)) |
| Regression | Known bugs can be re-introduced; CI proves the suite detects them |
| CI | GitHub Actions runs every test on each push and publishes the HTML report |

## Test coverage

**79 automated tests**: 62 API + 17 UI.

| Suite | File | Tests |
| ----- | ---- | :---: |
| API | `tests/api/auth.api.spec.js` | 6 |
| API | `tests/api/events.api.spec.js` | 14 |
| API | `tests/api/reservations.api.spec.js` | 18 |
| API | `tests/api/payment.api.spec.js` | 14 |
| API | `tests/api/cancellation.api.spec.js` | 10 |
| UI | `tests/ui/search.ui.spec.js` | 7 |
| UI | `tests/ui/booking.ui.spec.js` | 7 |
| UI | `tests/ui/reservations.ui.spec.js` | 3 |

## Tech stack

- [Playwright Test](https://playwright.dev/) with JavaScript
- Node.js 20+
- Express (demo application only)
- GitHub Actions

## Getting started

```bash
git clone https://github.com/lucasbrol/eventhub-playwright-tests.git
cd eventhub-playwright-tests
npm install
npx playwright install chromium
```

Playwright starts the EventHub app automatically before the tests run.

| Command | What it does |
| ------- | ------------ |
| `npm test` | Runs all tests (API + UI) |
| `npm run test:api` | Runs only the API tests |
| `npm run test:ui` | Runs only the UI tests |
| `npm run test:headed` | Runs the UI tests with a visible browser |
| `npm run test:bugs` | Runs all tests against the app with BUG-001 and BUG-002 re-introduced |
| `npm run report` | Opens the last HTML report |
| `npm start` | Starts the EventHub app at http://localhost:3000 to explore it manually |

Run a subset by tag:

```bash
npx playwright test --grep @REQ-03        # one requirement
npx playwright test --grep @TS21          # one scenario
npx playwright test --grep @negative      # all negative tests
npx playwright test --grep @BUG-002       # regression tests for one bug
```

## Bug mode: do the tests catch the bugs?

The manual project found two bugs, both later fixed:

- **BUG-001** — System allows users to reserve more than 6 tickets
- **BUG-002** — System confirms reservation with invalid payment information

The demo app can re-introduce them (`EVENTHUB_BUGS=BUG-001,BUG-002`). Running `npm run test:bugs`, exactly the **13 tests tagged `@BUG-001` / `@BUG-002` fail**, and every other test still passes. This shows the tests would catch these bugs if they came back (regression).

The CI job `bug-detection` runs this check on every push with [`scripts/verify-bug-detection.js`](scripts/verify-bug-detection.js).

## Project structure

```text
eventhub-playwright-tests/
├── app/                     # Demo EventHub application (system under test)
│   ├── server.js            # REST API + bug mode
│   ├── data.js              # Seed data (events, test users)
│   └── public/              # Web UI
├── pages/                   # Page Objects (UI)
├── support/
│   ├── eventhub-api.js      # API client used by the tests
│   ├── fixtures.js          # Custom fixtures (logged-in users, data reset)
│   └── test-data.js         # Central test data
├── tests/
│   ├── api/                 # API tests
│   └── ui/                  # UI tests
├── scripts/
│   └── verify-bug-detection.js
├── docs/
│   ├── api-reference.md
│   └── traceability-matrix.md
├── .github/workflows/playwright.yml
└── playwright.config.js
```

## Design decisions

- **API and UI tests in one project.** Most business rules (limits, payment validation, authorization) are tested at API level, which is faster and more precise. UI tests cover the user journeys and check that API errors are shown to the user.
- **Assertions stay in the tests.** The API client (`support/eventhub-api.js`) only builds requests and returns the raw response, so each test shows clearly what it expects.
- **Independent tests.** An automatic fixture resets the data before every test, so tests can run in any order.
- **Tests run one at a time (`workers: 1`).** The demo app keeps one shared in-memory state. Running in parallel would let one test reset data while another test is using it. A next step would be giving each worker its own data.
- **Login through the API in UI tests.** UI tests that are not about login receive an already logged-in page. Only the login tests use the login form.
- **User-facing locators.** Page Objects use `getByRole` and `getByLabel` (what the user sees) and `data-testid` only for elements without an accessible name.
- **Check the saved state, not only the response.** Important tests read the data again after an action (for example, after a failed payment the reservation must still be `pending_payment`).

## Next steps

- [ ] Postman collection for the same API, run with Newman
- [ ] SQL validation once the demo app uses a database
- [ ] Per-worker test data to allow parallel execution
- [ ] Cross-browser UI runs (Firefox, WebKit)
- [ ] Migrate to TypeScript

## Author

**Lucas Brasil** — Information Systems student at UFV (Federal University of Viçosa)

[GitHub](https://github.com/lucasbrol) · [EventHub manual QA project](https://github.com/lucasbrol/Eventhub-qa-project)
