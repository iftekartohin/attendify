# Attendify API Documentation

Base URL: `http://localhost:5000/api` (local) — in production the backend
serves the frontend from the same origin, so the base is just `/api`.

All request/response bodies are JSON unless noted (CSV/PDF exports).
Errors always look like `{ "message": "Human readable explanation" }`
with a matching HTTP status (400 validation, 401 not logged in,
403 wrong role / not allowed, 404 not found or no access, 409 conflict,
429 rate limited).

## Authentication

Login/register return a JWT. Send it on every other request:

```
Authorization: Bearer <token>
```

Roles: `teacher` and `student`. Students self-register; teacher accounts
are created by the administrator (`backend/scripts/createTeacher.js`) —
a `role` sent during registration is ignored.

## Pagination (list endpoints)

Every list endpoint accepts `?page=&limit=`:

```
GET /api/courses?page=2&limit=6
```

```json
{
  "courses": [ "...6 items..." ],
  "pagination": {
    "page": 2, "limit": 6, "total": 13, "totalPages": 3,
    "hasNextPage": true, "hasPrevPage": true
  }
}
```

- `page` defaults to 1, `limit` defaults to 10 when paging is requested
  and is capped at 100. Invalid values (`page=0`, `limit=abc`) → 400.
- **Backward compatible:** with no `page`/`limit`, the full list is
  returned as before (notifications and canteen orders keep their
  historical cap of 100), and `pagination` describes that single page.
- Paginated endpoints: courses, course students, my enrollments,
  sessions by course, my attendance, attendance by course, notifications,
  leave, notices, materials, assignments, quizzes, marks, forum,
  message thread, routine, exams, todos, books, book issues, events,
  canteen menu, canteen orders.

The React UI shows pagination controls (Previous / page numbers / Next,
"Showing X–Y of Z", Bangla + English) on: teacher & student course
lists, notifications, canteen menu, canteen orders, library books and
student attendance history.

## Rate limiting

| Limiter | Applies to | Default | Env override |
|---|---|---|---|
| Auth (strict) | `POST /auth/login`, `POST /auth/register` | 50 requests / 15 min / IP | `AUTH_RATE_LIMIT_MAX` |
| General | all `/api/*` | 1000 requests / 15 min / IP | `RATE_LIMIT_MAX` |

Window: `RATE_LIMIT_WINDOW_MS` (default 900000). Disable entirely with
`RATE_LIMIT_ENABLED=false`. Responses carry `RateLimit-*` headers;
exceeding a limit returns **429** `{ "message": "Too many requests..." }`.
Limiting is skipped when `NODE_ENV=test` (so the Jest suite does not trip
it; force it on with `RATE_LIMIT_IN_TEST=true`). Behind a proxy
(Render), set `TRUST_PROXY=1` so the real client IP is used.

## Injection protection & validation

- Any key containing `$` (MongoDB operators such as `$gt`, `$ne`,
  including bracket-style query keys like `?email[$gt]=`), any dotted
  key (`a.b`), and `__proto__` / `constructor` / `prototype` keys are
  rejected with **400** anywhere in body, query or params, at any depth.
  Example attack that is blocked:
  `POST /auth/login { "email": { "$gt": "" }, "password": { "$gt": "" } }`
- Book search text is regex-escaped (plain substring match, no pattern
  injection / ReDoS) and capped at 100 characters.
- Field validation: email format, password ≥ 6 chars, course name/code
  non-empty strings with length caps, quiz question shape, marks
  0 ≤ obtained ≤ total, feedback rating 1–5, menu price > 0, canteen
  bKash/Nagad numbers must match `01[3-9]XXXXXXXX`, TrxID format,
  `periodCount` ∈ {1,2,3}, schedule pattern days/periods, pagination
  parameters. Mongoose schema validation, unique indexes and CastError
  handling back these up (400/409).
- SQL injection is not applicable (MongoDB/Mongoose, no SQL), and
  Mongoose parameterises all queries; the operator-key rejection above
  is the NoSQL equivalent.

## Weighted period attendance (3-credit pattern)

A 3-credit course meets 2 days/week: one day **2 periods**, the other
day **1 period** (sometimes all **3 periods in one day**). Attendance is
weighted:

- Course: `creditHours` (default 3) and `schedulePattern`
  `[{ day: "Sunday", periods: 2, startTime: "10:00" }, { day: "Tuesday", periods: 1 }]`.
  Responses add `expectedPeriodsPerWeek` (pattern sum, else creditHours).
- Teacher starts **one QR session per class day** and selects
  **"Periods today"** = `periodCount` 1, 2 or 3. If omitted, it is
  auto-suggested from the weekly pattern for that weekday (else 1).
  Optional `date` (`YYYY-MM-DD`, default today in Asia/Dhaka) allows
  recording a missed day. Extra sessions on the same day are allowed
  (extra class), each with its own weight; starting a new session ends
  the previous active one.
- **One student scan = one attendance record** with
  `periodsCredited = session.periodCount`. A duplicate scan in the same
  session is blocked (409).
- Manual correction credits the full weight for present/late, 0 for absent.
- **Percentage = Σ periodsCredited (present/late) / Σ periodCount of all
  sessions held × 100.** Late counts as present. Examples in a 2+1 week:
  present only the 2-period day → 2/3 = **66.67%**; only the 1-period
  day → **33.33%**; absent the 2-period day loses 2. Defaulter list and
  low-attendance warnings use this weighted percentage.
- Reports/history/CSV/PDF show per-session **date, periods (weight),
  status, credited**, plus present-periods / total-periods totals.

---

## Endpoint table

Auth column: — = public, 🔑 = any logged-in user, T = teacher, S = student.

### Health & auth (`/api/auth`, rate-limited login/register)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | `{ status: "ok", app: "Attendify API" }` |
| POST | `/auth/register` | — | Direct role-choice register. Body `{ name, email, password, role, studentId?, teacherId?, managerId? }` → 201 `{ token, user }` |
| POST | `/auth/login` | — | Body `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | 🔑 | Current user |
| PUT | `/auth/profile` | 🔑 | Body `{ name?, studentId?, semester?, section?, photo? (data:image/… ≤ ~700KB) }` |
| GET | `/auth/id-card` | 🔑 | `{ user, qrCode }` digital ID QR (data URL) |

```http
POST /api/auth/login
{ "email": "teacher@attendify.demo", "password": "Teacher123" }
→ 200 { "token": "eyJ…", "user": { "id": "…", "name": "Demo Teacher",
        "email": "teacher@attendify.demo", "role": "teacher", … } }
```

### Courses & enrollments

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/courses` | 🔑 | Teacher: own courses + `enrolledCount`, `sessionCount`. Student: all courses + `enrolled` flag. Paginated |
| POST | `/courses` | T | Body `{ courseName, courseCode, creditHours?, schedulePattern? }` → 201 `{ course }` |
| GET | `/courses/:id` | 🔑 | One course (teacher: own only) |
| PUT | `/courses/:id` | T | Update name/code/`creditHours`/`schedulePattern` (own only) |
| DELETE | `/courses/:id` | T | Delete course + its enrollments/sessions/attendance |
| GET | `/courses/:id/students` | T | Enrolled students. Paginated |
| POST | `/enrollments/:courseId` | S | Enroll (409 if already enrolled) |
| GET | `/enrollments/my` | S | My enrollments with course+teacher. Paginated |
| DELETE | `/enrollments/:courseId` | S | Unenroll |

```http
POST /api/courses
{ "courseName": "Data Structures", "courseCode": "CSE-2101", "creditHours": 3,
  "schedulePattern": [ { "day": "Sunday", "periods": 2, "startTime": "10:00" },
                       { "day": "Tuesday", "periods": 1, "startTime": "10:00" } ] }
→ 201 { "course": { "_id": "…", "courseCode": "CSE-2101", "creditHours": 3,
        "schedulePattern": [ … ], "expectedPeriodsPerWeek": 3 } }
```

### QR sessions & attendance

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/sessions` | T | Start QR session. Body `{ courseId, periodCount? (1\|2\|3), date?, expiresInMinutes? (1–120), locationCheck?, latitude?, longitude?, radiusMeters? }` → 201 `{ session, qrCode, token, scheduledPeriodsToday }` |
| POST | `/sessions/:id/rotate` | T | Rotate QR token (every 15 s; previous valid 5 s grace) |
| GET | `/sessions/:id/live` | T | Live present list + counts + `periodCount` |
| PATCH | `/sessions/:id/stop` | T | Stop session; warns defaulters (weighted < 75%) |
| GET | `/sessions/course/:courseId` | T | Sessions of a course with `presentCount`, `dateKey`, `periodCount`. Paginated |
| POST | `/attendance/mark` | S | Body `{ token, deviceId?, latitude?, longitude? }` → 201, `periodsCredited = periodCount`. 409 duplicate, 403 not enrolled / wrong device / outside radius |
| POST | `/attendance/manual` | T | Body `{ sessionId, studentId, status: present\|late\|absent }` — credits full weight or 0 |
| POST | `/attendance/reset-device/:studentId` | T | Clear one-device binding |
| GET | `/attendance/my?courseId=` | S | My records (session populated with `dateKey`, `periodCount`). Paginated |
| GET | `/attendance/course/:courseId` | T | All records of own course. Paginated |

```http
POST /api/sessions
{ "courseId": "…", "periodCount": 2, "expiresInMinutes": 5 }
→ 201 { "message": "Attendance session started (2 periods today — one scan counts as 2 attendances).",
        "session": { "id": "…", "dateKey": "2026-12-13", "periodCount": 2,
                     "periodLabel": "2 periods", "status": "active", … },
        "qrCode": "data:image/png;base64,…", "token": "…" }

POST /api/attendance/mark
{ "token": "…", "deviceId": "phone-1" }
→ 201 { "message": "Attendance marked as Present (counts as 2 attendances).",
        "attendance": { "status": "present", "periodsCredited": 2, … } }
```

Only the SHA-256 hash of the QR token is stored. Anti-proxy: rotating QR
(15 s + 5 s grace), one-device binding, optional classroom location check.

### Reports & exports (weighted periods)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/reports/teacher/overview` | T | Totals + per-course `{ creditHours, schedulePattern, expectedPeriodsPerWeek, enrolled, sessions, totalPeriods }` |
| GET | `/reports/teacher/course/:courseId` | T | `{ course, totalClasses, totalPeriods, expectedPeriodsPerWeek, periodBreakdown[], students[] }`; each student: `presentPeriods, absentPeriods, percentage, periods[{date, periods, status, credited}]` |
| GET | `/reports/teacher/course/:courseId/defaulters` | T | Students below 75% weighted |
| GET | `/reports/teacher/course/:courseId/export.csv` | T | Excel CSV, one row per student per class day: `Student ID, Student Name, Email, Date, Periods, Status, Credited, Present Periods, Total Periods, Percentage` |
| GET | `/reports/teacher/course/:courseId/export.pdf` | T | PDF with Date / Periods / Status / Credited columns |
| GET | `/reports/student/overview` | S | `{ totalPeriods, presentPeriods, absentPeriods, percentage, lowAttendance, courses[] }` with per-course period breakdown |

### Classroom

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/notifications` | 🔑 | My notifications + `unread` count. Paginated |
| PATCH | `/notifications/read-all` | 🔑 | Mark all read |
| PATCH | `/notifications/:id/read` | 🔑 | Mark one read |
| POST | `/leave` | S | Body `{ courseId, fromDate, toDate, reason }` |
| GET | `/leave` | 🔑 | Student: own. Teacher: own courses'. Paginated |
| PATCH | `/leave/:id` | T | Body `{ status: approved\|rejected, teacherNote? }` |
| GET | `/notices?courseId=` | 🔑 | Notices of an accessible course. Paginated |
| POST | `/notices` | T | Body `{ courseId, title, body? }` |
| POST | `/notices/:id/comments` | 🔑 | Body `{ text }` |
| DELETE | `/notices/:id` | T | Delete own notice |
| GET | `/materials?courseId=` | 🔑 | Class materials. Paginated |
| POST | `/materials` | T | Body `{ courseId, title, link?, description? }` |
| DELETE | `/materials/:id` | T | Delete own material |
| GET | `/assignments?courseId=` | 🔑 | Student sees only own submission; teacher sees all + names. Paginated |
| POST | `/assignments` | T | Body `{ courseId, title, description?, deadline, totalMarks? }` |
| POST | `/assignments/:id/submit` | S | Body `{ text?, link? }` (resubmit replaces) |
| PATCH | `/assignments/:id/grade` | T | Body `{ studentId, marks, feedback? }` |
| GET | `/quizzes?courseId=` | 🔑 | Student view hides `correctIndex`, shows `myAttempt`. Paginated |
| POST | `/quizzes` | T | Body `{ courseId, title, questions: [{ question, options[≥2], correctIndex }] }` |
| POST | `/quizzes/:id/attempt` | S | Body `{ answers: [index…] }` → `{ score, total }`; one attempt only (409) |
| GET | `/marks?courseId=` | 🔑 | Student: own marks. Teacher: all. Paginated |
| POST | `/marks` | T | Body `{ courseId, studentId, type?, title, obtained, total }` |
| GET | `/forum?courseId=` | 🔑 | Forum posts. Paginated |
| POST | `/forum` | 🔑 | Body `{ courseId, title, body? }` |
| POST | `/forum/:id/replies` | 🔑 | Body `{ text }` |
| GET | `/messages/contacts` | 🔑 | Teacher ↔ enrolled-student contacts |
| GET | `/messages/:userId` | 🔑 | Thread with a user (marks incoming read). Paginated |
| POST | `/messages` | 🔑 | Body `{ toUserId, text }` — only teacher ↔ own student |
| GET | `/routine` | 🔑 | Routine of my courses. Paginated |
| POST | `/routine` | T | Body `{ courseId, day, startTime, endTime, room? }` |
| DELETE | `/routine/:id` | T | Delete own entry |
| GET | `/exams` | 🔑 | Exam schedule of my courses. Paginated |
| POST | `/exams` | T | Body `{ courseId, title, date, time?, room? }` |
| DELETE | `/exams/:id` | T | Delete own exam |
| GET | `/todos` | 🔑 | My to-dos + upcoming assignment deadlines (student). Paginated |
| POST | `/todos` | 🔑 | Body `{ title, dueDate? }` |
| PATCH | `/todos/:id` | 🔑 | Body `{ done?, title? }` |
| DELETE | `/todos/:id` | 🔑 | Delete own to-do |
| POST | `/feedback` | S | Body `{ courseId, rating (1–5), comment? }` (anonymous to teacher) |
| GET | `/feedback?courseId=` | 🔑 | Student: own feedback. Teacher: anonymous `{ average, count, comments }` |

### Campus: library & events

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/books?q=` | 🔑 | Search title/author/category (substring). Paginated |
| POST | `/books` | T | Body `{ title, author?, category?, copies? }` |
| POST | `/books/:id/issue` | S | Request issue (409 if already pending/approved) |
| GET | `/book-issues` | 🔑 | Teacher/student: own. Canteen manager: all. Paginated |
| PATCH | `/book-issues/:id` | T | Body `{ status: approved\|rejected\|returned }` (updates availability) |
| GET | `/events` | 🔑 | Events. Paginated |
| POST | `/events` | T | Body `{ title, description?, date?, venue?, club? }` |
| DELETE | `/events/:id` | T | Delete own event |

### Campus canteen (Cash on Delivery + manual bKash/Nagad QR)

Payment note: bKash/Nagad here is **manual QR payment** (QR contains the
canteen number + amount + order reference; the customer (teacher/student) pays in the app
and submits the TrxID; the canteen verifies it). It is **not** the
official bKash/Nagad merchant gateway and no money moves through this
server. Cash on Delivery / cash at counter is always available.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/canteen/menu` | 🔑 | Menu items. Paginated |
| POST | `/canteen/menu` | Canteen | Body `{ name, price, emoji?, category?, description? }` |
| PUT | `/canteen/menu/:id` | Canteen | Update fields incl. `soldOut` |
| DELETE | `/canteen/menu/:id` | Canteen | Delete item |
| GET | `/canteen/settings` | 🔑 | `{ bkashNumber, nagadNumber, accountName, deliveryFee, usingDemoNumbers }` |
| PUT | `/canteen/settings` | Canteen | Update numbers/fee (numbers validated) |
| POST | `/canteen/payment-qr` | 🔑 | Body `{ paymentMethod: bkash\|nagad, amount }` → checkout QR |
| POST | `/canteen/orders` | T/S | Body `{ items: [{ itemId, qty }], pickupTime?, paymentMethod: cash\|bkash\|nagad, transactionId?, fulfilment: pickup\|delivery, deliveryLocation? }` → order with pickup QR (+ payment QR if unpaid QR method) |
| GET | `/canteen/orders` | 🔑 | Teacher/student: own. Canteen manager: all. Paginated |
| PATCH | `/canteen/orders/:id` | Canteen | Body `{ status: Received\|Preparing\|Ready\|Out for delivery\|Delivered\|Completed\|Cancelled }` (+ `warning` if completing unpaid) |
| POST | `/canteen/orders/:id/payment` | T/S | Submit TrxID: body `{ transactionId }` → `pending_verification` |
| PATCH | `/canteen/orders/:id/payment` | Canteen | Body `{ action: verify\|reject\|mark_paid, note? }` |
| POST | `/canteen/orders/:id/rate` | T/S | Body `{ rating: 1–5 }` |
| GET | `/canteen/sales` | Canteen | Today's `{ totalOrders, revenue, paidTotal, unpaidTotal, pendingTotal, byPaymentMethod, topItems }` |

```http
POST /api/canteen/orders
{ "items": [{ "itemId": "…", "qty": 1 }], "paymentMethod": "bkash" }
→ 201 { "order": { "total": 120, "paymentStatus": "unpaid",
        "pickupCode": "A1B2C3D4", "pickupQr": "data:image/png;base64,…",
        "paymentQr": "data:image/png;base64,…", "paymentNumber": "017…" } }
```

## Testing

- `cd backend && npm test` — Jest + Supertest suite with coverage
  (see `docs/TEST_COVERAGE_REPORT.md`).
- `cd backend && npm run test:smoke` — standalone end-to-end smoke script
  (`tests/smoke.test.js`, needs `TEST_MONGO_URI` or mongodb-memory-server).
