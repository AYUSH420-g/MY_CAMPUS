# Design

All domain terms below follow [`UBIQUITOUS_LANGUAGE.md`](./UBIQUITOUS_LANGUAGE.md).

---

## Five Rules CampusCircle Enforces

1. **Ownership before edits or deletion:** Only the **Seller** (or an **Administrator**) can update or delete a **Marketplace Listing**, and only the **Reporter** (or an **Administrator**) can update, delete, or confirm a **Report** (`server/src/controllers/marketplaceController.js:227-232`, `server/src/controllers/marketplaceController.js:295-300`, `server/src/controllers/lostFoundController.js:209-214`, `server/src/controllers/lostFoundController.js:253-258`, `server/src/controllers/lostFoundController.js:318-323`).
2. **Flat Purchases never carry rental terms:** When a **Marketplace Listing** has **Listing Type** `buy` (**Flat Purchase**), the server forces its **Rental Period** to `'flat purchase'` and its **Security Deposit** to `0`, even if the client sends rental values (`server/src/controllers/marketplaceController.js:169-182`, `server/src/controllers/marketplaceController.js:258-262`).
3. **Auto-Matcher pairs only active opposite-type Reports on the same Campus:** A **Lost Item Report** only scores against `found` **Counterpart Items** (and vice versa) whose **Report Status** is `open` or `matched` on the same **Campus**; **Resolved Reports** are excluded (`server/src/services/matcherService.js:238-246`).
4. **Match Confirmation links two valid Reports atomically in one step:** A **Report** cannot be resolved twice, matched with itself, matched with another **Report** of the same type, or matched with an already **Resolved Report**. Confirming a **Match Confirmation** sets both records to `resolved` with reciprocal **Matched References** (`matchedWith`) and the same **Resolution Timestamp** (`server/src/controllers/lostFoundController.js:325-376`).
5. **Guest visitors never see Student contact details:** Unauthenticated requests to public **Marketplace Listing**, **Report**, or **Auto-Matcher** endpoints have the **Student**'s `email` and `phone` removed and `contactInfo.redacted` set to `true` (`server/src/utils/sanitize.js:39-58`).

---

## Three Design Decisions

### 1. Separating pure Auto-Matcher scoring from database queries and PII redaction
- **Principle applied:** Single Responsibility Principle (SOLID).
- **Where it lives:** `server/src/services/matcherService.js:65-276`
- **Before and why we changed it:** Earlier, location tokenization included generic words like `floor`, `room`, and `2nd`, which caused unrelated buildings (e.g., *Engineering Building 2nd Floor* vs. *Library 2nd Floor*) to receive location points. Scoring also returned only a raw total and queried MongoDB without campus filtering or guest redaction. We extracted pure functions (`stemToken`, `extractKeywords`, `calculateMatchScore`) with `excludeLocationNoise` filtering and a 4-part `breakdown`, keeping database queries and `sanitizeDocumentContact` in `findMatchesForItem`.

### 2. Centralizing input/output sanitization at the controller boundary
- **Principle applied:** Trust Boundary & Common Reuse Principle (avoiding duplicate controller logic).
- **Where it lives:** `server/src/utils/sanitize.js:5-58` (used in `server/src/controllers/marketplaceController.js:234`, `server/src/controllers/lostFoundController.js:223`, and `server/src/services/matcherService.js:259`)
- **Before and why we changed it:** Before, `updateMarketplaceItem` passed raw `req.body` straight into `findByIdAndUpdate` (allowing a caller to overwrite protected fields like `seller` or `views`), search strings went directly into `new RegExp(search)` (crashing with HTTP 500 on `[` or `(`), and guest responses exposed `email` and `phone`. Moving `escapeRegex`, `pickFields`, `parsePagination`, and `sanitizeDocumentContact` into one shared module closes mass-assignment, ReDoS/regex crashes, and PII leaks across both domains uniformly.

### 3. Fail-fast JWT configuration and single-source database status
- **Principle applied:** Dependency Inversion / Single Source of Truth Boundary.
- **Where it lives:** `server/src/config/jwt.js:7-18` and `server/src/config/db.js:20-23`
- **Before and why we changed it:** `authController.js` and `authMiddleware.js` both repeated `process.env.JWT_SECRET || 'campuscircle_super_secret_jwt_key_2026_dev'` inline, which meant production deployments could silently sign **JWTs** with a hardcoded fallback string. Similarly, `api/index.js` tracked a local `isConnected` boolean instead of inspecting Mongoose's real connection state. Centralizing secret lookup in `getJwtSecret()` (which throws in production if missing/short) and exposing `getDbStatus()` makes configuration and health checks rely on one verified source.

---

## One Boundary

Our core domain logic (the **Auto-Matcher** in `server/src/services/matcherService.js` and the Mongoose domain rules in `server/src/models/` and `server/src/controllers/`) stops at two clear boundaries:

1. **HTTP Trust Boundary (`server/src/app.js:44-68`, `server/src/middleware/authMiddleware.js:5-56`, `server/src/utils/sanitize.js:5-58`):** All incoming HTTP traffic passes through security headers, an explicit CORS origin allowlist, JSON body size limits (`2mb`), optional/required **JWT** verification, rate limiting (`server/src/middleware/rateLimiter.js:4-56`), and field whitelisting before touching any database model. Outgoing public payloads pass through `sanitizeDocumentContact` so external scrapers are blocked from reading **Student** contact info.
2. **Database Persistence Boundary (`server/src/config/db.js:25-72`):** Domain controllers depend on Mongoose models and `connectDB()`/`getDbStatus()`, never directly on MongoDB driver setup. This protects the product from external MongoDB Atlas downtime or missing local credentials by transparently falling back to an embedded in-memory MongoDB instance (`mongodb-memory-server`) in local development and automated tests.

---

## AI Use

- **Tools used and for what:** Used an AI coding assistant (Antigravity / Gemini) to scaffold React modal/page components, refine the **Auto-Matcher** synonym and location-noise filters, draft the Node `node:test` integration/unit test suite, and review security gaps.
- **One AI suggestion we rejected, and why:** Early deployment boilerplate suggested keeping wildcard CORS (`origin: true` with `credentials: true` in `server/src/app.js`) and keeping a hardcoded default `JWT_SECRET` string fallback in all environments so the server would never fail to boot. We rejected both because wildcard CORS with credentials allows arbitrary third-party origins to probe the API, and a silent fallback JWT secret in production lets anyone forge valid **JWTs**. Instead, we built an explicit origin allowlist (`CORS_ORIGINS`, `CLIENT_URL`, `VERCEL_URL` in `server/src/app.js:30-60`) and made `getJwtSecret()` (`server/src/config/jwt.js:13-15`) throw immediately in production if `JWT_SECRET` is missing or under 16 characters.
