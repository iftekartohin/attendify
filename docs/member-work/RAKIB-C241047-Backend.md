# Shaharia Abdullah Rakib — C241047 — Backend / API / Database

Department of CSE, IIUC · Attendify (Smart Campus Platform)

## My responsibilities

- Build the REST API with Node.js + Express (about 86 endpoints).
- Authentication and security: JWT, bcrypt password hashing, role checks.
- Attendance brain: period-weighted calculation and QR session rules.
- Anti-proxy protection: rotating QR, location check, one-device binding.
- Database design: MongoDB collections and Mongoose models.
- Canteen payment APIs (Cash on Delivery, bKash/Nagad TrxID verification).

## Modules / features I own (mapped to real files)

| Module | What it does | Files |
|---|---|---|
| Authentication | Register (always student), login, JWT issue/verify, bcrypt hashing, teacher created only by script | `backend/controllers/authController.js`, `routes/authRoutes.js`, `middleware/auth.js`, `scripts/createTeacher.js` |
| Courses + enrollment | Teacher CRUD own courses only, student enroll, duplicate enrollment blocked | `controllers/courseController.js`, `enrollmentController.js`, `models/Course.js`, `models/Enrollment.js` |
| QR session | Start/stop session, “Periods today” weight, rotating token every 15s (+5s grace), only SHA-256 hash stored | `controllers/sessionController.js`, `models/AttendanceSession.js`, `utils/token.js` |
| Attendance marking | Validate token, active session, expiry, enrollment, duplicate, location, device; credit periods | `controllers/attendanceController.js`, `models/Attendance.js` |
| Period logic | 3-credit course, weekly pattern (2 + 1 periods), percentage = credited ÷ total period weights | `backend/utils/period.js`, `models/Course.js` (`creditHours`, pattern) |
| Reports | Course/student reports, defaulter list (<75%), CSV/PDF export, manual correction, device reset | `controllers/reportController.js`, `routes/reportRoutes.js` |
| Classroom + campus APIs | Notices, materials, assignments, quizzes, marks, forum, messages, library, events, leave, notifications | `controllers/classroomController.js`, `campusController.js`, `models/Extras.js`, `utils/notify.js` |
| Canteen + payment APIs | Menu, orders, COD/delivery, bKash/Nagad QR + TrxID verify/reject, payment settings, sales split | canteen parts of `controllers/campusController.js`, `routes/extrasRoutes.js`, `models/Extras.js` |
| Security middleware | Rate limiting (auth 50/15min, API 1000/15min), NoSQL-injection sanitize (`$` operators rejected), error handler, CORS | `middleware/rateLimit.js`, `middleware/sanitize.js`, `middleware/errorHandler.js`, `backend/app.js` |
| Pagination (server) | `?page=&limit=` + metadata on 21 list endpoints | `backend/utils/pagination.js` |
| Database | 24 collections, relationships, seed demo data, DB connection | `backend/models/` (User, Course, Enrollment, AttendanceSession, Attendance, Extras), `config/`, `scripts/seedDemo.js` |

## Key files to open if sir asks “show your code”

1. `backend/utils/period.js` — period weight + percentage formula.
2. `backend/controllers/sessionController.js` — QR session + rotating token.
3. `backend/controllers/attendanceController.js` — all validation checks.
4. `backend/middleware/auth.js` + `rateLimit.js` + `sanitize.js` — security.
5. `backend/models/AttendanceSession.js` — `periodCount`, `tokenHash` fields.

## What I will show sir (code walkthrough, ~4 minutes)

1. Login request → password checked with bcrypt → JWT returned.
2. Teacher starts session with **Periods today = 2** → QR token is random,
   database stores only its hash, token rotates every 15 seconds.
3. Student marks present → server checks: valid token? session active?
   not expired? enrolled? not duplicate? right device/location?
4. Period calculation on the board: week = 2 + 1 = 3 periods; present only
   on the 2-period day = 2/3 = **66.7%**; only on the 1-period day = **33.3%**.
5. Security demo: too many login tries → rate limit (429); sending
   `{"$gt": ""}` style input → rejected by sanitize middleware.
6. Canteen payment: student submits bKash TrxID → status
   `pending_verification` → canteen verifies → `paid`.

## Likely viva questions (short answers)

1. **What is JWT?** — A signed token given after login; the server checks
   the signature on every request, so no session is stored on the server.
2. **Why bcrypt?** — Passwords are never saved as plain text; bcrypt saves
   a one-way hash with salt, so a database leak does not reveal passwords.
3. **How do you stop proxy attendance?** — Three layers: QR rotates every
   15 seconds, optional classroom location check, and one-device binding
   (teacher can reset a device from Reports).
4. **What is inside the QR code?** — Only a random session token. No
   student or course secret. The database keeps only the token's SHA-256 hash.
5. **Explain the period calculation.** — Each session has a weight
   (`periodCount` 1/2/3). One scan credits that many periods.
   Percentage = total credited periods ÷ total period weights × 100.
   Late counts as present.
6. **How is duplicate attendance stopped?** — One attendance record per
   student per session is enforced on the server before saving.
7. **Why MongoDB when sir said PostgreSQL/MySQL?** — Our data is document
   shaped (notices, orders, quiz attempts) and MERN uses MongoDB naturally.
   `docs/DESIGN.md` shows the equivalent PostgreSQL schema and mapping, so
   migration is possible if sir requires it. We are asking sir's decision.
8. **What is rate limiting?** — A limit on requests per IP (auth: 50 per
   15 minutes). It stops password guessing; extra requests get HTTP 429.
9. **How do you stop injection attacks?** — Sanitize middleware rejects
   `$` operators and dotted keys in input; search text is regex-escaped.
   This is the MongoDB equivalent of SQL-injection protection.
10. **How does bKash payment work here?** — It is manual QR payment, not
    the official gateway: student pays to the canteen number, submits the
    TrxID, canteen verifies it in their app and marks the order paid.

## GitHub branch + PR plan (mine)

- My branches: `feature/authentication`, `feature/courses`,
  `feature/qr-session`, `feature/anti-proxy` (plus backend parts of
  canteen/report work agreed with Tohin).
- I commit only backend files, open a PR into `develop`, and Tohin or
  Kishore reviews it before merge.
- I review Tohin's frontend PRs for correct API use.

## ClickUp tasks summary (mine)

- 35 assigned tasks (+1 shared epic) in `docs/clickup-import.csv`.
- Areas: auth/roles, courses/enrollment, QR session + anti-proxy,
  attendance + period logic, reports/export, classroom/campus/canteen APIs,
  security middleware, database schema.
- Sprints: Sprint 1 core attendance API, Sprint 2 classroom/student-life
  APIs, Sprint 3 canteen/payment APIs + Atlas/Render backend configuration.

## Update (2026-12-14, live site)
- Separate `canteen` role with canteen-only API access; manager created by `backend/scripts/createCanteenManager.js` (teacher stays separate).
- Delivery charge default ৳20 (pickup free), optional menu stock with auto Sold Out, new-order notification only to the canteen manager (teacher and student order and pay as customers; canteen management is canteen-manager only).
- Live: https://attendify-0z1y.onrender.com · Code: https://github.com/iftekartohin/attendify
