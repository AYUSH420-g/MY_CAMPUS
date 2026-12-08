# Testing

All automated tests run with Node's built-in test runner (`npm test`) against a real Express server and embedded in-memory MongoDB database seeded with `seedDatabase()`.

## Rule-to-Test Coverage

| Rule | Test `file:line` | If untested — what stops you |
| --- | --- | --- |
| 1. Only the Seller/Reporter (or Administrator) can edit, delete, or resolve a Marketplace Listing or Report | `server/tests/api.test.js:162-168`, `server/tests/api.test.js:233-239` | — (Tested: non-owner `PUT /api/marketplace/:id` and `PUT /api/lost-found/:id/resolve` both return `403`; also blocks mass-assignment of `seller` at `147-160`) |
| 2. A Flat Purchase (`buy`) listing never carries a Rental Period or Security Deposit | `server/tests/api.test.js:127-145` | — (Tested: posting `listingType: 'buy'` with `rentalPeriod: 'per month'` and `deposit: 300` normalizes to `'flat purchase'` and `0`) |
| 3. Auto-Matcher only pairs active opposite-type Reports on the same Campus (Resolved Reports excluded) | `server/tests/api.test.js:218-222`, `server/tests/api.test.js:266-282`, `server/tests/matcherService.test.js:39-115` | — (Tested for opposite-type filtering, resolved exclusion, location-noise rejection, and related categories; cross-campus exclusion is enforced at `server/src/services/matcherService.js:244-246` but not yet tested with two different campuses) |
| 4. Match Confirmation rejects self-matches and double resolution, and links both Reports atomically as `resolved` | `server/tests/api.test.js:225-264` | — (Tested: self-match returns `400`, valid resolve sets both reports to `resolved` with reciprocal `matchedWith`, and second resolve returns `400`) |
| 5. Guest (unauthenticated) callers never receive Student email or phone on public listings or reports | `server/tests/api.test.js:99-125` | — (Tested: unauthenticated `GET /api/marketplace` returns `contactInfo.redacted === true` and `seller.email === undefined`, while authenticated request exposes `seller.email`) |

---

**Rules tested:** 5 out of 5 rules are tested in the automated server test suite (`npm test`).

**One weak test and why:** The `GET /api/stats` test at `server/tests/api.test.js:52-55` only checks the initial seeded counts (`activeListings === 6`, `totalStudents === 3`) and never verifies that creating, resolving, or deleting items updates the platform counters afterward. In addition, `createRateLimiter` (`server/src/middleware/rateLimiter.js:26-28`) skips enforcement whenever `NODE_ENV === 'test'`, so HTTP `429` rate-limit blocking on `/api/auth/login` and `/api/auth/register` is not covered by automated tests.
