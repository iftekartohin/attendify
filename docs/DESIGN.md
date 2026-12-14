# Design Document — Attendify

**Team (CSE, IIUC):** IFTEQAR UDDIN TOHIN (C241073) · Shaharia Abdullah Rakib (C241047) · Sumit Barua Kishore (C241063R) · Companion to `SRS.md`
Diagrams: `docs/diagrams/` (PNG + Mermaid `.mmd` source for each).

## 1. System architecture

Attendify is a three-tier web application:

```
┌────────────────────────────┐   HTTPS / REST JSON    ┌─────────────────────────────┐
│  Presentation tier         │ ─────────────────────▶ │  Application tier           │
│  React (Vite) + Tailwind   │   JWT in Authorization │  Node.js + Express          │
│  React Router, Axios,      │ ◀───────────────────── │  routes → middleware (auth) │
│  Chart.js, html5-qrcode    │                        │  → controllers → models     │
└────────────────────────────┘                        └──────────────┬──────────────┘
                                                                     │ Mongoose (ODM)
                                                      ┌──────────────▼──────────────┐
                                                      │  Data tier                  │
                                                      │  MongoDB (Atlas)            │
                                                      │  24 collections, indexes    │
                                                      └─────────────────────────────┘
```

- **Frontend** (`frontend/src/`): pages per role/feature, reusable components
  (`Alert`, `StatCard`, `CoursePicker`, `QrScanner`, `LanguageToggle`),
  `AuthContext` + `LanguageContext` for state, one Axios service
  (`services/api.js`), Bangla/English strings in `i18n/translations.js`.
- **Backend** (`backend/`): `app.js` wires CORS, JSON body parsing (2 MB, for
  a small profile photo), route groups, and — in production — serves the built
  frontend from the same origin. `server.js` connects to MongoDB, optionally
  seeds demo data (`SEED_DEMO=true`), then listens.
- **Request flow:** React page → Axios → Express route → `protect`/`authorize`
  middleware (JWT verify + role check) → controller (ownership checks,
  validation) → Mongoose model → MongoDB → JSON response → UI update.
  Notifications are written by `utils/notify.js` inside the same request.
- **Deployment shape:** one Render web service (builds frontend, runs backend,
  serves both) + MongoDB Atlas. See `DEPLOYMENT.md`.

## 2. Database schema (as implemented — MongoDB collections)

Core collections live in `backend/models/` (one file each); extra-module
collections live in `backend/models/Extras.js`. Every document also has `_id`,
`createdAt`, `updatedAt` (Mongoose timestamps).

### 2.1 Core
| Collection | Fields (type, notes) | Keys / indexes |
|---|---|---|
| **User** | name (String, req), email (String, req, lowercase, format-checked), passwordHash (String, req, `select:false`), role (enum teacher/student/canteen), status (active/inactive), studentId, semester, section, photo (data-URL), deviceId (bound device, nullable) | unique: email |
| **Course** | courseName (req), courseCode (req, uppercase), teacherId → User, creditHours (Number, default 3), weeklySchedule[] {day, periods} — e.g. [{Sunday, 2}, {Tuesday, 1}] for a 3-credit course (2 days/week; sometimes 3 periods in one day) | unique: (teacherId, courseCode) |
| **Enrollment** | studentId → User, courseId → Course, enrolledAt | unique: (studentId, courseId) |
| **AttendanceSession** | courseId → Course, teacherId → User, **date, periodCount (1/2/3)** — the day's period weight ("Periods today", auto-suggested from `Course.weeklySchedule` for that weekday, teacher may override). **One session per class day**: a 2-period day is one session with `periodCount` = 2, a 3-period day one session with `periodCount` = 3; students scan once. startTime, endTime, status (active/ended), tokenHash (SHA-256, `select:false`), expiresAt, prevTokenHash + prevTokenValidUntil (rotation grace), tokenRotatedAt, locationCheck (bool), latitude, longitude, radiusMeters (default 100) | unique: tokenHash |
| **Attendance** | sessionId → AttendanceSession, courseId → Course, studentId → User, date, status (present/late/absent), **periodsCredited** (= session `periodCount` when present/late, 0 when absent), source (qr/manual) | unique: (sessionId, studentId) |

### 2.2 Classroom & communication (`Extras.js`)
| Collection | Fields | Relationships |
|---|---|---|
| **Notice** | courseId, teacherId, title, body, comments[] {userId, name, text, createdAt} | course 1—N notices; comments embedded |
| **Material** | courseId, teacherId, title, link, description | course 1—N |
| **Assignment** | courseId, teacherId, title, description, deadline, totalMarks, submissions[] {studentId, text, link, submittedAt, marks, feedback} | course 1—N; submissions embedded |
| **Quiz** | courseId, teacherId, title, questions[] {question, options[], correctIndex}, attempts[] {studentId, answers[], score, total, submittedAt} | course 1—N; questions/attempts embedded |
| **Mark** | courseId, teacherId, studentId, type (CT/Assignment/Midterm/Final/Quiz/Other), title, obtained, total | course 1—N, student 1—N |
| **ForumPost** | courseId, authorId, authorName, authorRole, title, body, replies[] {authorId, authorName, authorRole, text, createdAt} | course 1—N; replies embedded |
| **Message** | fromId → User, toId → User, text, read | user 1—N sent / received |
| **Feedback** | courseId, studentId, rating (1–5), comment | unique: (courseId, studentId); identity hidden from teacher |
| **Notification** | userId, type, title, body, link, read | user 1—N |
| **Leave** | studentId, courseId, fromDate, toDate, reason, status (pending/approved/rejected), teacherNote | student/course 1—N |
| **Routine** | courseId, teacherId, day (Sat–Fri enum), startTime, endTime, room | course 1—N |
| **Exam** | courseId, teacherId, title, date, time, room | course 1—N |
| **Todo** | userId, title, dueDate, done | user 1—N |

### 2.3 Campus & canteen (`Extras.js`)
| Collection | Fields | Relationships |
|---|---|---|
| **Book** | title, author, category, copies, available | — |
| **BookIssue** | bookId → Book, studentId, status (pending/approved/rejected/returned), issuedAt, returnedAt | book/student 1—N |
| **Event** | teacherId, title, description, date, venue, club | teacher 1—N |
| **MenuItem** | name, description, price, emoji, category, soldOut | — |
| **CanteenSettings** | key (`canteen`, unique, single document), bkashNumber, nagadNumber, accountName, deliveryFee | singleton config |
| **Order** | studentId, items[] {itemId → MenuItem, name, price, qty} (price/name snapshot), total, subtotal, deliveryFee, pickupTime, fulfilment (pickup/delivery), deliveryLocation, paymentMethod (cash/bkash/nagad), paymentStatus (unpaid/pending_verification/paid), transactionId, paymentNote, paidAt, verifiedBy → User, status (Received/Preparing/Ready/Out for delivery/Delivered/Completed/Cancelled), pickupCode, rating (1–5) | student 1—N; items embedded |

### 2.4 Relationships summary
- User(teacher) 1—N Course; User(student) M—N Course through Enrollment.
- Course 1—N AttendanceSession 1—N Attendance; User(student) 1—N Attendance. Attendance percentage = Σ `periodsCredited` (present/late) ÷ Σ `periodCount` of sessions held × 100 — one scan per class day, weighted by periods; reports show date / periods weight / status / credited, and manual correction is per session (full weight or 0).
- Course 1—N Notice/Material/Assignment/Quiz/Mark/ForumPost/Leave/Routine/Exam/Feedback.
- User 1—N Notification/Message/Todo/Order/BookIssue; Book 1—N BookIssue.
- The ER diagram (`diagrams/er.png`) shows the core entities with cardinality;
  embedded arrays are shown as attributes of their parent.

## 3. Normalization discussion

The design follows the same principles as relational normalization, applied to
a document database:

- **1NF (atomic values, no repeating groups):** every scalar field holds one
  value. Genuinely multi-valued parts that are always read/written with their
  parent (notice comments, assignment submissions, quiz questions/attempts,
  forum replies, order items) are embedded arrays of sub-documents — the
  document-model equivalent of a child table, kept with the parent because
  they are never queried independently.
- **2NF (no partial dependency):** facts about a course (name, code) live only
  in Course; facts about a user live only in User. Attendance stores only
  references (sessionId, courseId, studentId) plus its own facts (status,
  source, date) — courseId is kept deliberately as a denormalized shortcut so
  course-wise reports do not need a join through the session; it is set by the
  server from the session, so it cannot disagree.
- **3NF (no transitive dependency):** a student's name is not copied into
  Enrollment/Attendance/Mark; it is resolved by reference (`populate`) at read
  time. Two intentional, documented exceptions are **snapshots**, not
  redundancy errors: (1) Order items copy `name` and `price` at purchase time
  so a later menu price change does not rewrite past orders; (2) ForumPost /
  comments copy `authorName`/`authorRole` for display speed. Both are
  historical/display data, and the authoritative record remains in
  MenuItem/User.
- **Integrity:** unique compound indexes play the role of UNIQUE constraints
  (email; teacher+courseCode; student+course; session+student;
  course+student feedback), enums act as CHECK constraints, and `required`
  fields act as NOT NULL.

## 4. Relational mapping — equivalent PostgreSQL schema

The same design maps cleanly to PostgreSQL. Embedded arrays become child
tables; ObjectId references become foreign keys; enums become CHECK
constraints (or native ENUM types). Core tables (extra-module tables follow
the identical pattern and are listed after):

```sql
CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL CHECK (role IN ('teacher','student','canteen')),
  status        VARCHAR(10) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','inactive')),
  student_id    VARCHAR(30) DEFAULT '', semester VARCHAR(20) DEFAULT '',
  section       VARCHAR(20) DEFAULT '', photo TEXT DEFAULT '',
  device_id     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id            BIGSERIAL PRIMARY KEY,
  course_name   VARCHAR(160) NOT NULL,
  course_code   VARCHAR(30)  NOT NULL,
  teacher_id    BIGINT NOT NULL REFERENCES users(id),
  credit_hours  INTEGER NOT NULL DEFAULT 3,
  weekly_schedule JSONB NOT NULL DEFAULT '[]',  -- e.g. [{"day":"Sunday","periods":2},{"day":"Tuesday","periods":1}]
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, course_code)
);

CREATE TABLE enrollments (
  id          BIGSERIAL PRIMARY KEY,
  student_id  BIGINT NOT NULL REFERENCES users(id),
  course_id   BIGINT NOT NULL REFERENCES courses(id),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, course_id)
);

CREATE TABLE attendance_sessions (
  id                     BIGSERIAL PRIMARY KEY,
  course_id              BIGINT NOT NULL REFERENCES courses(id),
  teacher_id             BIGINT NOT NULL REFERENCES users(id),
  date                   DATE NOT NULL,
  period_count           INTEGER NOT NULL DEFAULT 1
                         CHECK (period_count IN (1,2,3)),  -- "Periods today" weight; one session per class day
  start_time             TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_time               TIMESTAMPTZ,
  status                 VARCHAR(10) NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active','ended')),
  token_hash             TEXT NOT NULL UNIQUE,
  expires_at             TIMESTAMPTZ NOT NULL,
  prev_token_hash        TEXT,
  prev_token_valid_until TIMESTAMPTZ,
  token_rotated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  location_check         BOOLEAN NOT NULL DEFAULT FALSE,
  latitude               DOUBLE PRECISION,
  longitude              DOUBLE PRECISION,
  radius_meters          INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE attendance (
  id         BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES attendance_sessions(id),
  course_id  BIGINT NOT NULL REFERENCES courses(id),
  student_id BIGINT NOT NULL REFERENCES users(id),
  date       TIMESTAMPTZ NOT NULL DEFAULT now(),
  status     VARCHAR(10) NOT NULL DEFAULT 'present'
             CHECK (status IN ('present','late','absent')),
  periods_credited INTEGER NOT NULL DEFAULT 0
             CHECK (periods_credited IN (0,1,2,3)),  -- = session period_count if present/late, else 0
  source     VARCHAR(10) NOT NULL DEFAULT 'qr'
             CHECK (source IN ('qr','manual')),
  UNIQUE (session_id, student_id)
);
```

Remaining tables, same pattern (PK `id BIGSERIAL`, FKs as shown, timestamps on
every table): `notifications(user_id FK, type, title, body, link, read)`,
`leaves(student_id FK, course_id FK, from_date, to_date, reason, status CHECK,
teacher_note)`, `notices(course_id FK, teacher_id FK, title, body)` +
`notice_comments(notice_id FK, user_id FK, name, text)`,
`materials(course_id FK, teacher_id FK, title, link, description)`,
`assignments(course_id FK, teacher_id FK, title, description, deadline,
total_marks)` + `assignment_submissions(assignment_id FK, student_id FK, text,
link, submitted_at, marks, feedback, UNIQUE(assignment_id, student_id))`,
`quizzes(course_id FK, teacher_id FK, title)` +
`quiz_questions(quiz_id FK, question, options JSONB, correct_index)` +
`quiz_attempts(quiz_id FK, student_id FK, answers JSONB, score, total,
submitted_at, UNIQUE(quiz_id, student_id))`,
`marks(course_id FK, teacher_id FK, student_id FK, type CHECK, title,
obtained, total)`, `forum_posts(course_id FK, author_id FK, author_name,
author_role, title, body)` + `forum_replies(post_id FK, author_id FK,
author_name, author_role, text)`,
`messages(from_id FK, to_id FK, text, read)`,
`routines(course_id FK, teacher_id FK, day CHECK, start_time, end_time, room)`,
`exams(course_id FK, teacher_id FK, title, date, time, room)`,
`todos(user_id FK, title, due_date, done)`,
`books(title, author, category, copies, available)`,
`book_issues(book_id FK, student_id FK, status CHECK, issued_at, returned_at)`,
`events(teacher_id FK, title, description, date, venue, club)`,
`feedback(course_id FK, student_id FK, rating CHECK 1–5, comment,
UNIQUE(course_id, student_id))`,
`menu_items(name, description, price NUMERIC(10,2), emoji, category, sold_out)`,
`canteen_settings(key UNIQUE, bkash_number, nagad_number, account_name,
delivery_fee NUMERIC(10,2))`,
`orders(student_id FK, total, subtotal, delivery_fee, pickup_time,
fulfilment CHECK, delivery_location, payment_method CHECK, payment_status
CHECK, transaction_id, payment_note, paid_at, verified_by FK, status CHECK,
pickup_code, rating CHECK 1–5)` +
`order_items(order_id FK, item_id FK, name, price, qty)`.

### Mapping table
| MongoDB (implemented) | PostgreSQL (equivalent) |
|---|---|
| Collection | Table |
| Document / `_id` (ObjectId) | Row / `BIGSERIAL` primary key |
| ObjectId reference + `populate()` | Foreign key + `JOIN` |
| Embedded array (comments, submissions, items…) | Child table with FK to parent |
| Unique compound index | `UNIQUE (a, b)` constraint |
| `enum` in schema | `CHECK (col IN (...))` |
| `required: true` | `NOT NULL` |
| Mongoose typed queries (no string building) | Parameterized queries (`$1, $2…`) — SQL-injection protection |

## 5. Database choice — honest justification

The lab requirements say **PostgreSQL (preferred) or MySQL**. This project was
built with **MongoDB + Mongoose**, and this document does **not** claim a
migration happened. The reasons, stated plainly:

1. The project began as a MERN-stack build (MongoDB is the "M"), and the full
   feature set — attendance, classroom, campus, canteen — was implemented and
   tested on MongoDB before the lab's database preference was applied to it.
2. Several modules are naturally document-shaped: a quiz with its questions
   and attempts, an order with its items, a notice with its comments are read
   and written as one unit, which embedded sub-documents model directly.
3. The design still follows relational discipline: normalized entities,
   references instead of copied facts, unique indexes as constraints, enums
   as checks (§3). Section 4 shows the complete equivalent PostgreSQL schema,
   so the database-design learning outcomes (ER diagram, relationships,
   normalization) are demonstrated and a migration path is concrete: swap
   Mongoose models for tables + an ORM/query layer; routes, controllers'
   logic, and the frontend would not change shape.
4. Trade-off accepted: MongoDB gives no cross-collection foreign-key
   enforcement or multi-document transactions by default, so referential
   integrity is enforced in application code (ownership/enrollment checks)
   and by unique indexes. For a single-institution campus app at this scale
   that is acceptable; for a university-wide system with strict financial
   records, PostgreSQL would be the better choice.

**Decision needed from the course teacher:** accept MongoDB with this
justification + equivalent relational schema, or require a PostgreSQL
migration as follow-up work. The schema in §4 is ready either way.

## 6. Key design decisions

- **Weighted period attendance (sir's instruction):** a 3-credit course meets
  2 days/week — one day 2 periods, the other day 1 period, sometimes all 3
  periods in one day. So `Course.creditHours` defaults to 3 with a
  `weeklySchedule` pattern (day + periods) that auto-suggests "Periods today"
  when the teacher starts the day's **single** session; the session stores
  that weight as `periodCount` (1/2/3) and each attendance record stores
  `periodsCredited` (= `periodCount` when present/late, 0 when absent) — one
  QR scan per class day, never a separate scan per period. Percentage =
  Σ `periodsCredited` ÷ Σ `periodCount` of sessions held × 100. Example:
  Sunday (weight 2) + Tuesday (weight 1) = 3/week; present only Sunday →
  2/3 = 66.7% → defaulter (< 75%); present only Tuesday → 1/3 = 33.3%;
  a 3-period day is one session of weight 3, so one scan credits 3 and
  absence loses 3. Reports show date / periods weight / status / credited;
  manual correction is per session, full weight or 0.
- **QR token security:** token is random; only its SHA-256 hash is stored
  (`utils/token.js`), so a database leak does not reveal usable QR codes.
  Rotation every 15 s + 5 s grace defeats screenshot sharing without breaking
  scans in progress.
- **Anti-proxy layers:** rotating QR (time), optional location radius
  (place), one-device binding (device), enrollment + duplicate checks
  (identity). Each layer is independent; the teacher can reset a device
  binding from Reports.
- **Teacher cannot self-register:** the register endpoint forces
  `role: student`; teacher accounts come only from a server-side script —
  this prevents students creating teacher accounts.
- **Ownership everywhere:** controllers check `teacherId`/enrollment/own-id
  before returning or modifying data; role middleware alone is never trusted.
- **Manual payment honesty:** bKash/Nagad is QR + TrxID + human verification,
  clearly labelled in the UI and README — not presented as a gateway.
- **One-service deployment:** Express serves the built React app, so there is
  one URL, no CORS friction in production, and HTTPS (needed for the camera)
  comes from the host.
- **i18n:** all UI strings in one translations file; language choice persists
  in the browser; user content is never auto-translated.

## 7. Diagrams index
| Diagram | Files | Shows |
|---|---|---|
| Use case | `diagrams/use-case.png/.mmd` | Teacher/student actors and system use cases |
| Class | `diagrams/class.png/.mmd` | Core model classes, fields, methods, associations |
| Activity | `diagrams/activity-attendance.png/.mmd` | Attendance marking flow with decision points |
| Sequence | `diagrams/sequence-qr-attendance.png/.mmd` | Teacher session → QR rotation → student scan → validation |
| ER | `diagrams/er.png/.mmd` | Entities, attributes, cardinality |
| System architecture | `diagrams/system-architecture.png/.mmd` | Tiers, hosting, external services |
| Component | `diagrams/component.png/.mmd` | Frontend/backend components and dependencies |


> Update (2026-12-14): a separate **Canteen Manager** role (`canteen`) manages only the canteen (menu, orders, payment settings, sales); teacher work stays separate; canteen management is canteen-manager only, teacher and student both order as customers, new-order notifications go only to the canteen manager. Canteen accounts are created only via `backend/scripts/createCanteenManager.js` (no self-registration). Delivery orders add a delivery charge (default ৳20, editable in Payment Settings) to the total; pickup is free.
