# Test scenarios

Integration tests use real PostgreSQL and Redis. Browser tests use the production build.

| Required scenario                                           | Integration (`apps/api/test`)   | Browser (`apps/web/e2e`)            |
| ----------------------------------------------------------- | ------------------------------- | ----------------------------------- |
| 1. Create a product; invalid or incomplete composition      | `passports.test.ts`, scenario 1 | `critical-journey.spec.ts`          |
| 2. Publish; QR and portal open the exact version            | `passports.test.ts`, scenario 2 | `critical-journey.spec.ts`          |
| 3. Repeated import, no duplicates; conflict if file changes | `jobs.test.ts`, scenario 3      | `jobs.spec.ts`                      |
| 4. Recover from a temporary adapter or worker failure       | `jobs.test.ts`, scenario 4      | `jobs.spec.ts`                      |
| 5. Simultaneous edit, 409 and resolution                    | `passports.test.ts`, scenario 5 | `concurrent-editing.spec.ts`        |
| 6. Consult history without altering the publication         | `passports.test.ts`, scenario 6 | `history-and-accessibility.spec.ts` |

## Also covered

- Sessions, the limits of each role, and isolation between companies: `access.test.ts`.
- A draft written without connection, recovered after a reload: `concurrent-editing.spec.ts`.
- Automatic WCAG A and AA rules, and no horizontal overflow at 390 px, on every main screen:
  `history-and-accessibility.spec.ts`.
- Percentages, states, templates, comparison of drafts, circuit breaker and CSV reading: unit
  tests beside the code.

## Not covered

- Load and endurance.
- Browsers other than Chromium.
- Use with screen readers by people who depend on them.
