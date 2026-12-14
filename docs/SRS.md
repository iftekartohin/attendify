# Software Requirements Specification (SRS) — Attendify

**Project:** Attendify — Smart Campus Platform (QR Attendance + Classroom + Canteen)
**Team:** 3 members, Department of CSE, International Islamic University Chittagong (IIUC)
**Course:** Software Engineering Lab
**Version:** 1.0 · **Status:** Implemented system (this SRS describes the delivered application)

### Team members

| Name | Student ID | Department | Role |
|---|---|---|---|
| IFTEQAR UDDIN TOHIN | C241073 | CSE, IIUC | Frontend / UI + live demo |
| Shaharia Abdullah Rakib | C241047 | CSE, IIUC | Backend / API / Database |
| Sumit Barua Kishore | C241063R | CSE, IIUC | Testing / Documentation / Presentation |

> The roles above are a suggested split of the main responsibility, not a hard wall:
> every member works from their own `feature/*` branch, tasks are assigned
> across all three members in ClickUp (see `PROJECT_MANAGEMENT.md` and
> `clickup-import.csv`), and **all members review Pull Requests** — a PR is
> reviewed and approved by another member, never self-merged (see
> `GITHUB_WORKFLOW.md`).

---

## 1. Introduction

### 1.1 Purpose
This document specifies the functional and non-functional requirements of
Attendify, a web-based smart campus platform. It is the reference for design
(see `DESIGN.md`), project management (see `PROJECT_MANAGEMENT.md`), testing,
and the final presentation.

### 1.2 Problem statement
Paper-based and roll-call attendance is slow, error-prone, and easy to fake
(proxy attendance — a present student answering for an absent friend).
Teachers then spend extra time compiling percentages and defaulter lists by
hand. At the same time, routine, notices, assignments, marks, leave
applications, library requests, and canteen orders are scattered across paper,
notice boards, and chat groups, so students miss information.

### 1.3 Product overview
Attendify replaces roll call with a **rotating QR code**: the teacher starts a
session, a QR code is shown in class and changes every 15 seconds, and enrolled
students scan it with their phone camera to mark themselves present. Location
checking and one-device binding make proxy attendance difficult. Around this
core, the platform adds a classroom (notices, materials, assignments, MCQ
quizzes, marks, forum), student-life tools (routine, exams, leave,
notifications, profile/digital ID, to-do, CGPA calculator), campus services
(library, events, anonymous feedback), and a campus canteen with ordering and
Cash on Delivery / bKash / Nagad manual-QR payment. The interface is available
in **English and Bangla**.

### 1.4 Definitions
| Term | Meaning |
|---|---|
| Session | One attendance-taking event for **one class day** of a course on one date, started/stopped by the teacher. It carries a weight, `periodCount` (1/2/3 = "Periods today"); students scan **once** for the whole day |
| Period weight (`periodCount`) | How many periods that day's class counts as. A 3-credit course meets 2 days/week: one day 2 periods, the other day 1 period (sometimes all 3 periods in one day). One scan on a 2-period day credits 2 attendances; one scan on a 3-period day credits 3 |
| Periods credited (`periodsCredited`) | Periods a student's attendance record earns: equal to the session's `periodCount` when present/late, 0 when absent |
| Period | One class period — the unit attendance is counted in, even though students scan only once per class day (see period weight above) |
| Credit hours | Course weight; default **3 credits** = 3 periods per week |
| Rotating QR | QR token regenerated every 15 s; previous token valid 5 s more (grace) |
| Defaulter | Student whose attendance percentage is below 75% |
| TrxID | Transaction ID from a bKash/Nagad payment, submitted by the student for manual verification |
| FR / NFR | Functional / Non-functional requirement |

### 1.5 References
- Software Engineering Lab Project Requirements (course PDF)
- `README.md` (features, API summary), `docs/DESIGN.md`, `docs/DEPLOYMENT.md`,
  `docs/SETUP.md`, `docs/GITHUB_WORKFLOW.md`, `docs/PROJECT_MANAGEMENT.md`

## 2. Scope

**In scope:** three roles (teacher, student, canteen manager); course management and enrollment;
QR attendance with anti-proxy controls; attendance reports and export;
classroom communication and assessment; routine/exams/leave/notifications/
messages/profile/digital ID; to-do and CGPA tools; library, events, anonymous
feedback; canteen menu, ordering, pickup/delivery, manual payment verification
and sales summary; Bangla/English UI; deployment on MongoDB Atlas + Render.

**Out of scope:** official bKash/Nagad merchant gateway (payment is manual QR +
TrxID verification — no money moves through the server); native mobile apps
(the web app is mobile-responsive); university ERP integration; biometric or
face-recognition attendance; online exam proctoring; multi-institution tenancy;
an admin/super-user role (teacher accounts are created by a secure script).

## 3. Users and roles
| Role | Description | Account creation |
|---|---|---|
| Teacher | Owns courses; runs QR sessions; publishes classroom content; manages library/events; canteen customer (orders food, no management access) | Direct self-registration with own Teacher ID/email/password, active immediately (open/demo choice); script/seed also available |
| Canteen Manager | Manages only the canteen: menu, orders/status, payment settings + TrxID/cash verification, sales. No course/attendance/classroom access | Direct self-registration with own email/password (optional Manager ID), active immediately; script/seed also available |
| Student | Enrolls in courses; marks attendance; uses classroom, campus and canteen services | Direct self-registration with Student ID/email/password |

## 4. Functional Requirements

### 4.1 Authentication and profile
- **FR-01** A user shall choose Teacher, Student or Canteen Manager at registration and register with their own ID (Teacher ID / Student ID / optional Manager ID), email and password; the chosen role account shall be active immediately with no approval waiting (open/demo registration choice). Invalid roles shall be rejected.
- **FR-02** Teacher and student shall log in with email + password and receive a JWT; passwords shall be stored only as bcrypt hashes.
- **FR-03** Protected pages and APIs shall require a valid JWT and enforce role-based authorization (teacher-only / student-only / own-data-only).
- **FR-04** A logged-in user shall view and edit their profile (name, student ID, semester, section, photo) and view a digital ID card with a QR code.
- **FR-05** The user shall log out, ending the client session.

### 4.2 Courses and enrollment
- **FR-06** A teacher shall create, edit, and delete their own courses (course name + code; code unique per teacher) and shall not modify another teacher's course. Each course shall store `creditHours` (default 3) and a weekly schedule pattern (day + number of periods, e.g. Sunday 2 periods, Tuesday 1 period).
- **FR-07** A student shall browse available courses, enroll, and unenroll; duplicate enrollment shall be rejected (enforced by a unique index).
- **FR-08** A teacher shall view the enrolled-student list of their own course.
- **FR-08a** Each course shall have a unique 6-character join code (unambiguous alphabet). The owning teacher shall see/copy it and may regenerate it (old code stops working); a student shall join by entering the code (duplicate join rejected, invalid code rejected, attempts rate-limited). The join code shall never appear in student-facing course lists, and joining shall reveal only course title/code and teacher name.
- **FR-08b** Any user shall change their own email/password from Profile with current-password confirmation, staying logged in. A teacher shall manage users (search, paginated list) and promote/demote registered users between student/teacher/canteen manager, but shall not change their own role — as a correction tool; direct registration already creates the chosen role.

### 4.3 QR attendance (core)
- **FR-09** A teacher shall start **one attendance session per class day** for their course, selecting **"Periods today"** = 1, 2, or 3 (the session's `periodCount` weight), with an expiry time, and stop it early. The value shall be auto-suggested from the course's weekly schedule pattern for that weekday (e.g. Sunday → 2, Tuesday → 1) and the teacher may change it (e.g. to 3 when all periods are held in one day). There is **no separate session or scan per period**.
- **FR-10** The system shall display a QR code containing only a random token; the database shall store only the token's SHA-256 hash.
- **FR-11** The QR token shall rotate every 15 seconds; the previous token shall remain valid for a 5-second grace period, after which a screenshot of it shall be rejected.
- **FR-12** A student shall mark attendance by scanning the QR **once** with the camera or by typing the manual code shown under the QR. That single mark credits the full weight of the day: the attendance record's `periodsCredited` equals the session's `periodCount` (present/late) or 0 (absent).
- **FR-13** The server shall accept a mark only if the token is valid, the session is active and not expired, the student is enrolled in the course, and the student has not already marked this session (unique session+student index).
- **FR-14** The teacher may enable a location check: the server shall reject marks from outside a configurable radius (default 100 m) of the classroom coordinates.
- **FR-15** A student account shall bind to the first device used to mark attendance; marks from another device shall be rejected until the teacher resets the binding.
- **FR-16** During a session the teacher shall see a live present list.
- **FR-17** The teacher shall manually correct attendance (present / late / absent) **per session (class day)**. Correction is all-or-nothing for that day: present/late credits the session's full `periodCount`, absent credits 0.
- **FR-18** The student shall see their attendance history (date, periods weight, status, periods credited), credited/absent period totals, percentage = (Σ `periodsCredited` for present/late ÷ Σ `periodCount` of sessions held) × 100, and a low-attendance warning below 75%.

### 4.4 Reports
- **FR-19** The teacher shall see course-wise and student-wise reports (credited periods, absent periods, percentage) with charts and a **per-session breakdown** (date + periods weight + status + periods credited), for their own courses only.
- **FR-20** The teacher shall see a defaulter list (weighted period percentage < 75%) per course.
- **FR-21** The teacher shall download a course attendance report as Excel-compatible CSV and as PDF.

### 4.5 Classroom
- **FR-22** The teacher shall post notices per course; course members shall read and comment on them.
- **FR-23** The teacher shall share class materials (title + link/notes); members shall view them.
- **FR-24** The teacher shall create assignments with deadline and total marks; students shall submit text/link; the teacher shall grade with marks and feedback.
- **FR-25** The teacher shall create MCQ quizzes; each student shall attempt once and see the score immediately; the teacher shall see all scores. A second attempt shall be rejected.
- **FR-26** The teacher shall publish marks (CT, Assignment, Midterm, Final, Quiz, Other); a student shall see only their own marks.
- **FR-27** Course members shall use a forum (posts + replies) for Q&A.
- **FR-28** Teachers and their enrolled students shall exchange direct messages.
- **FR-29** A student shall give anonymous course feedback (rating 1–5 + comment, once per course); the teacher shall see only the average and comments, never the student's identity.

### 4.6 Student life
- **FR-30** The teacher shall publish the class routine and exam schedule per course; members shall view them.
- **FR-31** A student shall apply for leave (course, dates, reason); the teacher shall approve/reject with a note.
- **FR-32** The system shall notify users (new QR session, low attendance, leave decision, notice, assignment, quiz, marks, message, order status) with an unread-count bell; users shall mark notifications read.
- **FR-33** A student shall manage a personal to-do list (manual items plus assignment deadlines shown alongside).
- **FR-34** A student shall calculate SGPA and overall CGPA from course credits and grade points.

### 4.7 Campus services
- **FR-35** The teacher shall manage library books (title, author, category, copies); students shall search books and request issue; the teacher shall approve/reject and mark returns, keeping the available-copy count correct.
- **FR-36** The teacher shall publish campus events/club notices; all users shall view them.

### 4.8 Campus canteen
- **FR-37** Only the canteen manager shall manage the menu (name, description, price, category, sold-out toggle); sold-out items shall not be orderable.
- **FR-38** A teacher or student (customer) shall build a cart and place a pre-order with pickup time, choosing **pickup** or **delivery** (classroom/hostel location; optional delivery fee set by the canteen).
- **FR-39** Payment options shall be: (a) **Cash on Delivery** — pay at the counter or to the rider; order stays `unpaid` until the canteen marks cash received; (b) **bKash/Nagad manual QR** — checkout shows a QR containing the canteen number, amount, and order reference plus a copy-number button; the customer pays in the bKash/Nagad app and submits the TrxID.
- **FR-40** Payment status shall move `unpaid → pending_verification → paid`; the canteen shall verify or reject a submitted TrxID (reject returns the order to `unpaid` with a note). A customer shall not verify their own payment; teachers have no canteen management access.
- **FR-41** Only the canteen manager shall set the bKash/Nagad numbers, account name, and delivery fee in Payment Settings (stored in the database).
- **FR-42** Order status shall progress Received → Preparing → Ready → Completed (pickup) or Received → Preparing → Out for delivery → Delivered (delivery), with a warning before completing an unpaid order; each order shall have a QR pickup token.
- **FR-43** The customer (teacher/student) shall see own order history and rate a completed order (1–5).
- **FR-44** Only the canteen manager shall see the canteen management panel: orders, payment verification, and daily sales split by payment method with paid/unpaid/pending totals.

### 4.9 Interface
- **FR-45** The UI shall offer a Bangla/English toggle (login, register, and sidebar); the choice shall persist in the browser; user-entered content stays as entered.
- **FR-46** The UI shall be responsive/mobile-first, with form validation, loading states, and clear error messages; long lists shall be paginated or capped (see NFR-08).

## 5. Non-Functional Requirements

### 5.1 Security
- **NFR-01** JWT authentication on all protected APIs; bcrypt password hashing; password hashes and QR token hashes never returned by the API (`select: false`).
- **NFR-02** Authorization on every endpoint: role checks plus ownership checks (own courses / own data only).
- **NFR-03** Input validation on server (required fields, enums, email format, rating ranges) and client (form validation).
- **NFR-04** Injection protection: all database access goes through Mongoose with typed schemas and parameterized queries (no string-built queries), which prevents NoSQL injection; the equivalent SQL-injection protection in a relational design is parameterized queries (see `DESIGN.md`).
- **NFR-05** CORS configured via `CLIENT_URL`; same-origin in production (backend serves the built frontend).
- **NFR-06** Secrets only in environment variables (`MONGO_URI`, `JWT_SECRET`); `.env` never committed.
- **NFR-07** Authentication endpoints should be rate-limited against brute-force login attempts (lab requirement; verify the final build/report for its status).

### 5.2 Performance and usability
- **NFR-08** List endpoints cap results (e.g. notifications/orders limited to the latest 100) so responses stay fast; the UI presents long lists in manageable pages/sections.
- **NFR-09** QR rotation every 15 s must not interrupt a scan in progress (5 s grace).
- **NFR-10** The app must work on a phone browser (camera scan requires HTTPS in production; localhost is allowed in development).

### 5.3 Reliability and data integrity
- **NFR-11** Unique indexes enforce: user email; (teacher, course code); (student, course) enrollment; (session, student) attendance; (course, student) feedback; session token hash.
- **NFR-12** Attendance percentage is always computed from stored records, never typed in by hand.

### 5.4 Maintainability and portability
- **NFR-13** Layered structure (routes → controllers → models; React pages/components/services) with reusable components and a single Axios API service.
- **NFR-14** Runs on Node ≥ 18; deployable as one service (Render) + MongoDB Atlas; local setup documented in `SETUP.md`.

### 5.5 Testing
- **NFR-15** Backend tested with Jest + Supertest (unit + API tests), target ≥ 70% coverage (preferred 80%+); results in the test coverage report (`TEST_COVERAGE_REPORT.md`). In addition, a 97-check API smoke test exercises the full feature set end to end.

## 6. User Stories with Acceptance Criteria

**US-01 (Teacher — start QR session).** As a teacher, I want to start one QR
session for today's class of my course so students mark attendance with a
single scan, however many periods the class covers.
- AC: Given I own the course, when I start a session, "Periods today" is auto-suggested from the weekly pattern (e.g. Sunday → 2) and I can change it to 1/2/3; when I set expiry and start, a QR + manual code appear and enrolled students are notified.
- AC: The QR changes every 15 s; a code older than the 5 s grace is rejected.
- AC: I can stop the session; further marks are rejected.

**US-02 (Student — mark attendance).** As a student, I want to scan the QR so
my presence is recorded without roll call.
- AC: Given I am enrolled and the session is active, when I scan once, then I see "Attendance marked as Present", I am credited the day's full period weight (e.g. 2 on a 2-period day), and my percentage updates.
- AC: Scanning again in the same session is rejected as duplicate.
- AC: If I am not enrolled, outside the location radius (when enabled), or on a different bound device, the mark is rejected with a clear message.

**US-03 (Teacher — reports).** As a teacher, I want course reports, a
defaulter list, and Excel/PDF export so I don't compile percentages by hand.
- AC: Report shows credited periods/absent periods/percentage per student, with a per-session breakdown (date + periods weight + status + credited), for my course only.
- AC: Defaulters are exactly the students whose weighted period percentage is below 75%.
- AC: CSV opens in Excel; PDF downloads with the same rows.

**US-04 (Student — know my standing).** As a student, I want my percentage and
a warning below 75% so I can recover in time.
- AC: Dashboard/history show present, absent, percentage; warning appears when < 75%.

**US-05 (Teacher/Student — classroom).** As a teacher, I want notices,
materials, assignments, quizzes, and marks in one place; as a student, I want
to submit, attempt once, and see my own marks.
- AC: Assignment submission after creation is stored with time; grading shows marks + feedback to that student.
- AC: Second quiz attempt is rejected; score is shown immediately after the first.
- AC: A student cannot see another student's marks.

**US-06 (Student — leave).** As a student, I want to apply for leave online and
know the decision.
- AC: Teacher approves/rejects with a note; I receive a notification with the decision.

**US-07 (Student — canteen order).** As a student, I want to pre-order food,
choose pickup or delivery, and pay cash or bKash/Nagad.
- AC: Sold-out items cannot be ordered; delivery adds the configured fee.
- AC: For bKash/Nagad I see a QR with number + amount, submit my TrxID, and the order shows pending verification until the canteen verifies it.
- AC: I receive status notifications and a QR pickup token; I can rate the completed order.

**US-08 (Teacher — canteen panel).** As the canteen manager, I want to manage
the menu, orders, payment verification, and daily sales.
- AC: I can verify/reject TrxIDs and mark cash received; completing an unpaid order warns first.
- AC: Sales summary splits totals by payment method (paid/unpaid/pending).

**US-09 (All — language).** As a user, I want the interface in Bangla or English.
- AC: Toggle switches all UI text and persists across visits; my entered content is unchanged.

**US-10 (Student — campus life).** As a student, I want routine, exams, library,
events, to-do, CGPA, profile, and digital ID in the same app.
- AC: Book issue request decrements availability only after teacher approval; return restores it.
- AC: CGPA calculator returns SGPA/CGPA from entered credits and grade points.

## 7. Constraints
- **C-01** Stack fixed by the lab: React frontend, Node.js + Express backend, REST APIs.
- **C-02** The lab prefers PostgreSQL/MySQL; this implementation uses MongoDB — the honest justification and the equivalent relational schema are in `DESIGN.md` §5–6. No migration is claimed.
- **C-03** Camera QR scanning requires HTTPS (or localhost) and a device camera; a manual-code fallback is therefore mandatory.
- **C-04** Location check depends on browser geolocation permission and GPS accuracy; it is optional per session.
- **C-05** bKash/Nagad payment is manual (no merchant gateway credentials), so verification is a human step.
- **C-06** Free-tier hosting (Render free plan + Atlas free cluster) — cold starts are possible.

## 8. Assumptions
- **A-01** One institution; canteen work is assigned to a separate Canteen Manager account, teacher work stays separate; canteen management access is canteen-manager only and teacher/student both order as customers. New-order notifications go only to the canteen manager. Delivery charge default ৳20 (editable), pickup free.
- **A-02** Students have a smartphone with a browser and camera.
- **A-03** The teacher displays the QR in the classroom (projector/screen) and students are physically present.
- **A-04** Demo seed data (teacher/student accounts, a course, canteen menu, placeholder payment numbers) is replaced with real data before real use.
- **A-05** Email addresses are unique identifiers; no email verification or password-reset flow in this scope.
- **A-06** Class pattern (sir's instruction): a course is **3 credits**, classes run **2 days per week** — one day has **2 periods**, the other day **1 period**; sometimes all **3 periods** are held in one day. Attendance is taken **once per class day** (one QR scan), but counted **by period weight**: the session stores `periodCount` (1/2/3, auto-suggested from the weekly pattern), a present/late mark credits that many periods, and absence on a 2-period day loses 2. There is no separate scan per period.

### Worked example — weighted period percentage
Course CSE-2101 (3 credits): **Sunday = 2 periods, Tuesday = 1 period → 3 periods/week.**
In one week the teacher holds two sessions: Sunday with `periodCount` = 2 and
Tuesday with `periodCount` = 1 (total weight held = 2 + 1 = 3). Students scan
**once** each day.

- Present only on the 2-period day: credited 2 of 3 → **2 ÷ 3 × 100 = 66.7%** — below 75%, so the student is on the defaulter list and sees the low-attendance warning. (Being absent that day would have lost 2 periods at once.)
- Present only on the 1-period day: credited 1 of 3 → **1 ÷ 3 × 100 = 33.3%**.
- Present both days: credited 3 of 3 → **100%**.
- If all 3 periods are held in one day instead, the teacher starts one session with "Periods today" = 3 and a single scan credits **3 attendances**; absence that day loses all 3. The formula is unchanged:
  percentage = Σ `periodsCredited` (present/late) ÷ Σ `periodCount` (sessions held) × 100.

## 9. Traceability (requirement → where it is satisfied)
| Lab requirement | Satisfied by |
|---|---|
| SRS, FR, NFR, user stories | This document |
| Use case / class / activity / sequence diagrams | `docs/diagrams/` (PNG + Mermaid source) |
| ER diagram + database schema + normalization | `docs/diagrams/er.*`, `docs/DESIGN.md` |
| System architecture + component diagrams | `docs/diagrams/system-architecture.*`, `component.*` |
| ClickUp (epic/feature/story/task/subtask, backlog, sprint, burndown) | `docs/PROJECT_MANAGEMENT.md` + `docs/clickup-import.csv` |
| GitHub main/develop/feature + PRs | `docs/GITHUB_WORKFLOW.md`, `.github/pull_request_template.md` |
| Jest + Supertest, ≥70% coverage | Test coverage report (`TEST_COVERAGE_REPORT.md`) |
| JWT, hashing, validation, injection protection, rate limiting, CORS | NFR-01…NFR-07; code in `backend/middleware/`, `backend/models/` |
| README, setup, API, deployment docs | `README.md`, `docs/SETUP.md`, README API table, `docs/DEPLOYMENT.md` |
| Deployment URL + final presentation | `docs/DEPLOYMENT.md`, `docs/Attendify-Final-Presentation.pptx` |
