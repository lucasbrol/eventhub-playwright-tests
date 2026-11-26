# Traceability Matrix

Links each requirement and test scenario from the [manual QA project](https://github.com/lucasbrol/Eventhub-qa-project) to the automated tests in this repository.

Every automated test is tagged with its scenario ID, so any row can be run on its own:

```bash
npx playwright test --grep @TS07
```

| Requirement | Scenario | Description | API tests | UI tests |
| ----------- | -------- | ----------- | :-------: | :------: |
| REQ-01 | TS01 | Search for an event by name | 1 | 1 |
| REQ-01 | TS02 | Search returns relevant events | 1 | 1 |
| REQ-02 | TS03 | Filter by category | 1 | 1 |
| REQ-02 | TS04 | Filter by date | 1 | 1 |
| REQ-02 | TS05 | Filter by location | 1 | 1 |
| REQ-03 | TS06 | Reserve between 1 and 6 tickets | 3 | — |
| REQ-03 | TS07 | Cannot reserve more than 6 tickets | 2 | 1 |
| REQ-04 | TS08 | Reserve available tickets | 2 | — |
| REQ-04 | TS09 | Cannot reserve unavailable tickets | 2 | 1 |
| REQ-05 | TS10 | Cancel an existing reservation | 2 | 1 |
| REQ-05 | TS11 | Availability increases after cancellation | 1 | 1 |
| REQ-05 | TS12 | New reservation after cancellation | 1 | — |
| REQ-06 | TS13 | Cannot confirm without valid payment information | 8 | 1 |
| REQ-06 | TS14 | Reservation not confirmed when payment fails | 1 | 1 |
| REQ-07 | TS15 | Confirmation after successful payment | 1 | 1 |
| REQ-07 | TS16 | No confirmation after unsuccessful payment | 1 | 1 |
| REQ-01 | TS19 | Select an event from the search results | — | 1 |
| REQ-04 | TS20 | Proceed to payment after selecting tickets | — | 1 |
| REQ-05 | TS21 | Users can only cancel their own reservations | 3 | 1 |

TS17 and TS18 are not automated: they were excluded in the manual project because the requirements did not define their expected behavior.

Some tests are not linked to a scenario ID because they cover cases the original scenarios did not list (for example: authentication, wrong data types, `0` and negative quantities, paying twice, cancelling twice). These are candidates for new scenarios in the manual project.

## Regression tests for known bugs

| Bug | Summary | Tests tagged | Run |
| --- | ------- | :----------: | --- |
| BUG-001 | System allows users to reserve more than 6 tickets | 3 (2 API + 1 UI) | `npx playwright test --grep @BUG-001` |
| BUG-002 | System confirms reservation with invalid payment information | 10 (9 API + 1 UI) | `npx playwright test --grep @BUG-002` |

Both bugs can be re-introduced in the demo app with `npm run test:bugs`. In that mode exactly these 13 tests fail, which proves the suite would catch a regression. The CI job `bug-detection` checks this on every push.
