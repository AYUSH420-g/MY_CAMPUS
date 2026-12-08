# Ubiquitous Language

The shared vocabulary for CampusCircle. Every team member, document, and code file uses these exact words for the product's concepts.

---

## Domain Terms

| Term | Definition | Aliases to avoid | Named in code at |
| --- | --- | --- | --- |
| **Student** | A registered university member with an institutional email, campus name, student ID, and hashed password | Account, member, user profile, client | `server/src/models/User.js:4-54` |
| **Seller** | A Student who creates and manages one or more Marketplace Listings for sale or rent | Vendor, merchant, lister, provider | `server/src/models/MarketplaceItem.js:80-84` |
| **Buyer / Inquirer** | A Student who views a Marketplace Listing and contacts the Seller to arrange a purchase or rental | Customer, shopper, consumer | `client/src/components/ContactModal.jsx:5-54` |
| **Reporter** | A Student who submits a Lost Item Report or Found Item Report on campus | Creator, author, ticket logger | `server/src/models/LostFoundItem.js:73-77` |
| **Finder** | The Reporter of a Found Item Report who recovered lost property on campus | Discoverer, holder, custodian | `server/src/controllers/lostFoundController.js:143-168` |
| **Owner** | The Student who misplaced an item and submits a Lost Item Report to recover it | Seeker, victim, claimant | `server/src/models/LostFoundItem.js:5-9` |
| **Administrator** | A privileged user (`role: 'admin'`) allowed to edit, delete, or resolve any listing or report | Superuser, root, moderator | `server/src/models/User.js:45-49` |
| **Campus** | The university setting (default `Dhirubhai Ambani University`) that scopes Student profiles, Meetup Locations, and Auto-Matcher queries | University, college, tenant | `server/src/models/User.js:26-30` |
| **Student ID** | The university-issued identifier (for example `DAU-2024-108`) stored on a Student's profile | Roll number, badge number, campus ID | `server/src/models/User.js:31-35` |
| **Demo Student** | One of the three pre-seeded Student accounts (`Aarav Mehta`, `Diya Patel`, `Rohan Deshmukh`) available for quick sign-in | Mock user, dummy account | `server/src/seed/seedData.js:15-44` |
| **Marketplace Listing** | An item posted by a Seller for purchase or rental in INR (`₹`) | Post, ad, product, listing entry | `server/src/models/MarketplaceItem.js:3-98` |
| **Listing Type** | Whether a Marketplace Listing is a `buy` (Flat Purchase) or `rent` (Campus Rental) | Deal type, mode, sale kind | `server/src/models/MarketplaceItem.js:30-35` |
| **Flat Purchase (`buy`)** | A Marketplace Listing sold permanently for a one-time price with `flat purchase` period and `₹0` Security Deposit | Buy-out, one-time sale | `server/src/controllers/marketplaceController.js:258-262` |
| **Campus Rental (`rent`)** | A Marketplace Listing loaned for a Rental Period with an optional refundable Security Deposit | Lease, borrow, hire | `server/src/controllers/marketplaceController.js:169-182` |
| **Rental Period** | The loan duration on a Campus Rental (`per day`, `per week`, `per month`, or `per semester`) | Duration, term, lease window | `server/src/models/MarketplaceItem.js:41-45` |
| **Security Deposit** | A refundable INR amount held during a Campus Rental to cover damage or loss | Bond, caution deposit, advance | `server/src/models/MarketplaceItem.js:46-50` |
| **Item Condition** | The wear grade of a Marketplace Listing (`Brand New`, `Like New`, `Gently Used`, `Acceptable`) | Quality, state, grade | `server/src/models/MarketplaceItem.js:51-55` |
| **Meetup Location** | The campus spot agreed upon for handing over a Marketplace Listing (for example `Central Foyer / SAC`) | Pick-up point, address, venue | `server/src/models/MarketplaceItem.js:56-61` |
| **Listing Status** | Availability state of a Marketplace Listing: `active`, `reserved`, `rented`, or `sold` | Inventory flag, item state | `server/src/models/MarketplaceItem.js:85-89` |
| **Report** | A lost or found record submitted by a Reporter detailing missing or recovered property | Ticket, submission, post, log | `server/src/models/LostFoundItem.js:3-102` |
| **Lost Item Report** | A Report with `type: 'lost'` filed by an Owner looking for missing property | Lost ticket, missing ad | `server/src/models/LostFoundItem.js:5-9` |
| **Found Item Report** | A Report with `type: 'found'` filed by a Finder documenting recovered property | Found ticket, recovery log | `server/src/models/LostFoundItem.js:5-9` |
| **Incident Location** | The building or room where property was lost or found (for example `Resource Centre 2nd Floor`) | Spot, place, zone | `server/src/models/LostFoundItem.js:38-42` |
| **Date Occurred** | When the item was lost or found, used to score time closeness | Event date, loss date, report time | `server/src/models/LostFoundItem.js:48-51` |
| **Identifying Marks** | Distinctive features (stickers, scratches, initials) used to confirm ownership before handover | Clues, secrets, specs | `server/src/models/LostFoundItem.js:53-58` |
| **Report Status** | Lifecycle state of a Report: `open`, `matched`, or `resolved` | Ticket state, phase | `server/src/models/LostFoundItem.js:78-82` |
| **Counterpart Item** | An active Report of the opposite type (`found` for a `lost` Report, or `lost` for a `found` Report) | Opposite item, partner ticket | `server/src/services/matcherService.js:238-242` |
| **Auto-Matcher** | The scoring engine that compares a Report against active Counterpart Items on the same Campus | Recommender, AI bot, matchmaker | `server/src/services/matcherService.js:227-276` |
| **Match Score** | A 0–100 score built from category (35), text/brand/color overlap (35), location (20), and date closeness (10) | Similarity index, rating | `server/src/services/matcherService.js:111-221` |
| **Confidence Level** | The grade mapped from Match Score: `high` (≥ 70), `medium` (45–69), or `low` (< 45) | Quality tier, match grade | `server/src/services/matcherService.js:202-207` |
| **Match Confirmation** | Confirming a Counterpart Item match and marking both Reports `resolved` | Linking, binding, claim acceptance | `server/src/controllers/lostFoundController.js:306-386` |
| **Matched Reference** | The `matchedWith` link connecting two resolved Reports to each other | Paired ID, link key | `server/src/models/LostFoundItem.js:83-87` |
| **Resolution Timestamp** | The `resolvedAt` date recorded when a Report is marked `resolved` | Closed date, end time | `server/src/models/LostFoundItem.js:88-91` |
| **Resolved Report** | A Report in status `resolved`; it is excluded from future Auto-Matcher searches | Closed ticket, archived report | `server/src/services/matcherService.js:241` |

---

## Flagged Ambiguities

1. **"Item"** — Two meanings across the two modules: a product for sale/rent vs. a lost/found report.
   - **Which wins:** Use **Marketplace Listing** in the marketplace and **Report** (or **Lost Item Report** / **Found Item Report**) in Lost & Found.
2. **"Token"** — Two technical meanings in this repo: the login JWT passed in `Authorization` headers vs. a normalized search word in the Auto-Matcher.
   - **Which wins:** Use **JWT** for login authentication (`server/src/config/jwt.js:7`) and **Keyword** (or **Brand Token** / **Color Token**) for Auto-Matcher text scoring (`server/src/services/matcherService.js:48-60`).
3. **"User" vs "Seller" vs "Reporter"** — Three words for the same account depending on what the person is doing.
   - **Which wins:** Use **Student** for the account itself, **Seller** when listing/selling in the marketplace, and **Reporter** (or **Owner** / **Finder**) when filing or resolving a Lost & Found report.
4. **"Status"** — Exists in both domains with completely different values.
   - **Which wins:** Always say **Listing Status** (`active`, `reserved`, `rented`, `sold`) or **Report Status** (`open`, `matched`, `resolved`).
5. **"Location"** — Three different places exist: university name, trade spot, and loss/recovery spot.
   - **Which wins:** Use **Campus** for the university, **Meetup Location** for marketplace handovers, and **Incident Location** for where an item was lost or found.
6. **"Price" vs "Deposit"** — Both are INR amounts on a Campus Rental.
   - **Which wins:** **Price** is the non-refundable purchase amount or rental fee per **Rental Period**; **Security Deposit** (`deposit`) is the refundable safety amount returned after the rental ends.
7. **"Date"** — Three different timestamps exist on a Report.
   - **Which wins:** Use **Date Occurred** (`dateOccurred`) for when the item was lost/found, `createdAt` for when the form was submitted, and **Resolution Timestamp** (`resolvedAt`) for when it was resolved.
8. **"Match"** — Can mean the score, the candidate record, or the final confirmation.
   - **Which wins:** Use **Match Score** for the 0–100 number, **Counterpart Item** for a candidate record, and **Match Confirmation** for resolving two reports together.
