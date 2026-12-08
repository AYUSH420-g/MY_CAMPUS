# CampusCircle

**CampusCircle** is a college campus portal with two main features:
1. **Campus Marketplace**: Students can buy, sell, or rent textbooks, calculators, lab kits, electronics, and hostel gear in **Indian Rupees (₹)** with zero platform fees.
2. **Smart Lost & Found Auto-Matcher**: Students can post lost or found reports, and an automated scoring engine compares item categories, descriptions, brand/color keywords, campus buildings, and dates to suggest likely matches.

🌐 **Live URL:** https://my-campus-lovat.vercel.app

---

## Run Locally (3 Commands)

Requires **Node.js v18+** and **npm v9+**. No external database setup is needed — if `MONGODB_URI` is not set, the backend automatically starts an embedded in-memory MongoDB server and loads sample Indian campus data.

```bash
git clone https://github.com/AYUSH420-g/MY_CAMPUS.git && cd MY_CAMPUS
npm run install:all
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5001
- **Health Check:** http://localhost:5001/api/health

To run the automated test suite:

```bash
npm test
```

---

## Project Documentation

- [`UBIQUITOUS_LANGUAGE.md`](./UBIQUITOUS_LANGUAGE.md) — Domain terms, code locations, and resolved naming ambiguities.
- [`DESIGN.md`](./DESIGN.md) — Five enforced product rules, three design decisions with before/after context, system boundary, and AI usage notes.
- [`TESTING.md`](./TESTING.md) — Rule-to-test traceability table, coverage count, and honest test gaps.

---

## Demo Student Accounts

All pre-seeded demo accounts at **Dhirubhai Ambani University** use password `password123` (or click **1-Click Demo Student** in the app):

| Name | Email | Campus | Student ID |
| --- | --- | --- | --- |
| **Aarav Mehta** | `aarav@campus.edu` | Dhirubhai Ambani University | `DAU-2024-108` |
| **Diya Patel** | `diya@campus.edu` | Dhirubhai Ambani University | `DAU-2025-214` |
| **Rohan Deshmukh** | `rohan@campus.edu` | Dhirubhai Ambani University | `DAU-2023-076` |

---

## API Overview

All backend endpoints are served under `/api`. Protected routes expect `Authorization: Bearer <token>`.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new student account.
- `POST /api/auth/login` — Log in and receive a signed JWT.
- `GET /api/auth/me` — Get the signed-in student's profile (Authenticated).
- `PUT /api/auth/profile` — Update the signed-in student's profile (Authenticated).

### Campus Marketplace (`/api/marketplace`)
- `GET /api/marketplace` — Browse and filter listings by search text, category, `buy`/`rent`, condition, and price range. Guest requests hide seller email and phone.
- `GET /api/marketplace/:id` — View a single listing and increment its view count.
- `POST /api/marketplace` — Create a new listing (Authenticated).
- `PUT /api/marketplace/:id` — Update a listing (Owner or Admin only).
- `DELETE /api/marketplace/:id` — Delete a listing (Owner or Admin only).
- `GET /api/marketplace/my/listings` — List items posted by the signed-in student (Authenticated).

### Lost & Found (`/api/lost-found`)
- `GET /api/lost-found` — Browse and filter lost/found reports. Guest requests hide reporter email and phone.
- `GET /api/lost-found/:id` — View a single report and any linked match.
- `POST /api/lost-found` — Submit a lost or found report and run immediate auto-matching (Authenticated).
- `PUT /api/lost-found/:id` — Edit an active report (Reporter or Admin only).
- `DELETE /api/lost-found/:id` — Delete a report and clear any reciprocal link (Reporter or Admin only).
- `GET /api/lost-found/:id/matches` — Score and return matching counterpart reports.
- `PUT /api/lost-found/:id/resolve` — Confirm a match and mark both reports `resolved` (Reporter or Admin only).
- `GET /api/lost-found/my/reports` — List reports submitted by the signed-in student (Authenticated).

### Platform Health & Stats (`/api/stats`, `/api/health`)
- `GET /api/stats` — Public counts of active listings, lost/found reports, and registered students.
- `GET /api/health` — Returns service health and active database mode (`atlas`, `mongodb`, or `memory`).
