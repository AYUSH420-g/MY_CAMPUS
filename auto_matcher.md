# How the Auto-Matcher Works

The **Auto-Matcher** helps students recover lost items by comparing each Lost or Found report against active reports of the opposite type on the same campus and ranking the best candidates out of 100.

---

## 1. Who It Compares Against

- A **Lost Item Report** only checks **Found Item Reports** (and a **Found Item Report** only checks **Lost Item Reports**).
- Reports already marked **Resolved** are skipped.
- Only reports from the same **Campus** are compared (`server/src/services/matcherService.js:238-246`).

---

## 2. Cleans Up the Words

Before comparing descriptions, titles, tags, and identifying marks:

- It turns everything **lowercase**, removes punctuation, and removes filler words like `"the"`, `"my"`, `"lost"`, `"found"`, `"near"`, and `"item"` (`STOP_WORDS` in `server/src/services/matcherService.js:5-10`).
- It trims common plurals (`calculators` → `calculator`) and treats similar campus words as the same word using `SYNONYM_MAP` (for example, `earbuds` → `airpods`, `thermos` → `flask`, `spectacles` → `glasses`, `calc` → `calculator`) (`server/src/services/matcherService.js:22-45`, `63-73`).
- It also keeps hyphenated model numbers in both forms (for example, `ti-84` and `ti84`, `fx-991ex` and `fx991ex`) (`server/src/services/matcherService.js:99-103`).

---

## 3. Adds Up Points Out of 100 from 4 Checks

`calculateMatchScore()` (`server/src/services/matcherService.js:111-221`) scores each pair across four checks:

### Check 1 — Category (up to 35 points)
- Same category (for example, both `Calculators`) = **35 pts**
- Related categories (`Electronics` ↔ `Calculators` = **22 pts**, `Bags` ↔ `Clothing` = **20 pts**)

### Check 2 — Matching Words, Brand & Color (up to 35 points)
- Compares cleaned words across `title`, `description`, `tags`, and `identifyingMarks`.
- Every matching word gives **6 pts** (up to **25 pts** base overlap).
- **Bonus +6 pts** if both mention the same brand/model in `BRAND_TOKENS` (such as `casio`, `fx-991ex`, `milton`, `oneplus`, `apple`, `airpods`, `ti-84`).
- **Bonus +4 pts** if both mention the same color in `COLOR_TOKENS` (such as `black`, `navy`, `blue`, `white`).
- Total text score is capped at **35 pts**.

### Check 3 — Place on Campus (up to 20 points)
- First throws away generic building words like `"floor"`, `"room"`, `"2nd"`, `"building"`, `"bench"` (`LOCATION_STOP_WORDS` at `server/src/services/matcherService.js:13-19`) so `"Engineering Building 2nd Floor"` does not accidentally match `"Library 2nd Floor"`.
- **1** matching area/building word (like `resource` or `canteen`) = **15 pts**; **2 or more** = **20 pts**.

### Check 4 — How Close the Dates Are (up to 10 points)
- Compares `dateOccurred` between the two reports:
  - Within **3 days** = **10 pts**
  - Within **7 days** = **7 pts**
  - Within **14 days** = **4 pts**

---

## 4. Shows the Score & Reasons

- Total score is capped at **100** and mapped to a confidence band (`server/src/services/matcherService.js:202-207`):
  - **70+** = `high` (High Match)
  - **45–69** = `medium` (Medium Match)
  - **Under 45** = `low` (Low Match)
- When you click **Auto-Match** in `client/src/components/MatchModal.jsx:194-279`, the popup displays the percentage match badge, the 4-part score breakdown (`Category /35`, `Keywords /35`, `Location /20`, `Recency /10`), and plain reasons such as:
  - `Identical Category (Calculators)`
  - `Shared brand/model: casio`
  - `Location proximity: resource`

---

## 5. How We Implemented the Algorithm (Brief Overview)

1. **Automatic check on report creation (`server/src/controllers/lostFoundController.js:170-177`):** Right after saving a new Lost or Found report, the controller calls `findMatchesForItem(item._id, 30, 3)`. If any candidate scores `70` or higher, the new report's status automatically changes from `open` to `matched`.
2. **Pure scoring vs. database lookup (`server/src/services/matcherService.js:63-276`):** We separated pure word-cleaning and scoring functions (`stemToken`, `extractKeywords`, `calculateMatchScore`) from the MongoDB query (`findMatchesForItem`), so the scoring math can be unit-tested directly without a database (`server/tests/matcherService.test.js:1-115`).
3. **Privacy protection & match confirmation (`server/src/utils/sanitize.js:39-58`, `server/src/controllers/lostFoundController.js:306-386`):** `findMatchesForItem` hides reporter phone/email from guest callers using `sanitizeDocumentContact`, and clicking **Confirm Match** updates both matched reports together to `resolved` with mutual `matchedWith` links so they never appear in future searches.
