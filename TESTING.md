# Testing

All **24 automated tests** run with Node's built-in test runner (`npm test`) across 3 simple test files:
- `server/tests/matcherService.test.js` (8 unit tests — word cleanup, synonyms, noise filtering, scoring)
- `server/tests/sanitize.test.js` (5 unit tests — regex escaping, field whitelisting, pagination bounds, guest contact hiding)
- `server/tests/api.test.js` (11 integration tests — real Express server + embedded in-memory MongoDB seeded with `seedDatabase()`)

---

## Rule-to-Test Coverage

| Rule | Test `file:line` | If untested — what stops you |
| --- | --- | --- |
| 1. Only the Seller/Reporter (or Administrator) can edit, delete, or resolve a Marketplace Listing or Report | `server/tests/api.test.js:180-185`, `server/tests/api.test.js:299-304`, `server/tests/sanitize.test.js:16-22` | — (Tested: non-owner `PUT /api/marketplace/:id` and `PUT /api/lost-found/:id/resolve` both return `403`, and `pickFields` + `PUT` block mass-assignment of `seller`/`views` at `api.test.js:170-178`) |
| 2. A Flat Purchase (`buy`) listing never carries a Rental Period or Security Deposit | `server/tests/api.test.js:134-154` | — (Tested: posting `listingType: 'buy'` with `rentalPeriod: 'per month'` and `deposit: 300` normalizes to `'flat purchase'` and `0`) |
| 3. Auto-Matcher only pairs active opposite-type Reports on the same Campus (Resolved Reports excluded) | `server/tests/api.test.js:209-264`, `server/tests/api.test.js:326-338`, `server/tests/matcherService.test.js:42-141` | — (Tested: opposite-type filtering, cross-campus exclusion, resolved exclusion, location-noise rejection, and related categories) |
| 4. Match Confirmation rejects self-matches and double resolution, and links both Reports atomically as `resolved` | `server/tests/api.test.js:292-324` | — (Tested: self-match returns `400`, valid resolve marks both reports `resolved` with mutual `matchedWith`, and second resolve returns `400`) |
| 5. Guest (unauthenticated) callers never receive Student email or phone on public listings or reports | `server/tests/api.test.js:118-132`, `server/tests/sanitize.test.js:37-60` | — (Tested: guest `GET /api/marketplace` returns `contactInfo.redacted === true` and `seller.email === undefined`, while signed-in student receives `seller.email`) |

---

## All 24 Test Cases at a Glance

### 1. Auto-Matcher Unit Tests (`server/tests/matcherService.test.js` — 8 tests)
1. `stemToken` turns plural words into singular (`9-12`).
2. `stemToken` maps campus synonyms (`earbuds` → `airpods`, `thermos` → `flask`) (`14-18`).
3. `extractKeywords` drops stop words and keeps hyphenated models (`20-28`).
4. `extractKeywords` drops generic building noise (`floor`, `room`, `2nd`) (`30-40`).
5. `calculateMatchScore` gives high confidence (`>= 85`) to matching Casio calculator reports (`42-72`).
6. `calculateMatchScore` gives `0` location points for `"2nd Floor"` across different buildings (`74-94`).
7. `calculateMatchScore` handles related categories and `earbuds`/`airpods` synonym (`96-118`).
8. `calculateMatchScore` returns `low` confidence (`< 45`) for unrelated items (`120-141`).

### 2. Sanitization Unit Tests (`server/tests/sanitize.test.js` — 5 tests)
9. `escapeRegex` escapes regex characters safely (`10-14`).
10. `pickFields` drops protected fields like `seller` and `views` (`16-22`).
11. `parsePagination` enforces `page >= 1` and caps `limit <= 50` (`24-35`).
12. `sanitizeDocumentContact` hides email and phone for guests (`37-49`).
13. `sanitizeDocumentContact` keeps full contact info for signed-in students (`51-60`).

### 3. API Integration Tests (`server/tests/api.test.js` — 11 tests)
14. `GET /api/health` and `GET /api/stats` return memory DB mode and seeded counts (`62-72`).
15. `POST /api/auth/register` rejects passwords shorter than 6 characters (`74-80`).
16. `POST /api/auth/register` and `GET /api/auth/me` register and fetch a new student (`82-99`).
17. `PUT /api/auth/profile` rejects blank names and updates valid phone numbers (`101-116`).
18. `GET /api/marketplace` hides seller contact info for guests and survives regex search strings (`118-126`).
19. `GET /api/marketplace` exposes seller email when authenticated (`128-132`).
20. `POST /api/marketplace` forces `buy` listings to `flat purchase` and `0` deposit (`134-154`).
21. `PUT /api/marketplace/:id` blocks mass assignment and blocks non-owner edits with `403` (`156-188`).
22. `DELETE /api/marketplace/:id` lets the owner remove their listing (`190-207`).
23. Auto-Matcher pairs opposite-type reports on the same campus and ignores other campuses (`209-264`).
24. `PUT /api/lost-found/:id/resolve` blocks self-match/non-owner/double-resolve, resolves both reports, and hides resolved items from future matches (`266-339`).

---

**Rules tested:** 5 out of 5 rules are tested in the automated server test suite (`npm test`).

**One weak test and why:** The `GET /api/stats` test at `server/tests/api.test.js:68-71` only checks the initial seeded counts (`activeListings === 6`, `totalStudents === 3`) and never checks whether those counters update after listings or reports are created, resolved, or deleted. In addition, `createRateLimiter` (`server/src/middleware/rateLimiter.js:26-28`) skips enforcement whenever `NODE_ENV === 'test'`, so HTTP `429` rate-limit blocking on `/api/auth/login` and `/api/auth/register` is not covered by automated tests.
