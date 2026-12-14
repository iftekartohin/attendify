# Project Management (ClickUp) — Attendify

**Team (CSE, IIUC):** IFTEQAR UDDIN TOHIN (C241073) · Shaharia Abdullah Rakib (C241047) · Sumit Barua Kishore (C241063R)
This document is the complete ClickUp structure for Attendify, ready to
recreate in a ClickUp workspace. `docs/clickup-import.csv` contains the same
items in importable columns (ClickUp: Space → ⋯ → Import → CSV; map the
columns as shown in §7).

## 1. ClickUp hierarchy

```
Workspace: Attendify (Software Engineering Lab)
└── Space: Attendify Development
    ├── Folder: Product
    │   ├── List: Backlog
    │   ├── List: Sprint 1 — Core Attendance
    │   ├── List: Sprint 2 — Classroom & Student Life
    │   ├── List: Sprint 3 — Campus, Canteen, Polish & Deployment
    │   └── List: Bugs & Fixes
    └── Folder: Documentation & Submission
        └── List: Lab Deliverables
```

**Statuses (all lists):** `To Do → In Progress → In Review → Done`
**Priorities:** Urgent / High / Normal / Low
**Custom fields:** Type (Epic/Feature/User Story/Task/Subtask/Bug), Story
Points (number), Sprint (dropdown), Branch (text, e.g. `feature/qr-session`).
**Assignees:** the 3 team members, by suggested role — **IFTEQAR UDDIN TOHIN:
Frontend / UI + live demo · Shaharia Abdullah Rakib: Backend / API / Database ·
Sumit Barua Kishore: Testing / Documentation / Presentation**.
Every item in `clickup-import.csv` is assigned to one of the three team
members by name; when importing, make sure each name matches that
member's ClickUp account (see §8). Assignment rule:
implementation tasks go to the member who owns that layer (pages/UI →
IFTEQAR UDDIN TOHIN, models/APIs/validation → Shaharia Abdullah Rakib, tests/docs/presentation →
Sumit Barua Kishore); user-story rows go to Sumit Barua Kishore, who owns the acceptance
criteria and verifies each story; feature rows name the feature lead.
For full-stack slices (e.g. "Notices + comments") the assignee is the
lead — the other layer is contributed by the counterpart member, who
also reviews the Pull Request. **Every PR is reviewed by another
member; nobody self-merges** (see `GITHUB_WORKFLOW.md`).

Hierarchy rule: **Epic → Feature → User Story → Task → Subtask**, implemented
in ClickUp as tasks with subtasks (ClickUp nests tasks → subtasks; use the
Type custom field + naming prefixes `[Epic]`, `[Feature]`, `[Story]` so the
levels stay visible, or use ClickUp's task-type feature where available).

## 2. Epic and Features

**[Epic] Attendify — Smart Campus Platform** — Replace roll-call attendance
with rotating-QR attendance and bring classroom, campus services, and the
canteen into one Bangla/English web app.

| # | Feature | Sprint | Points | Suggested owner (lead) |
|---|---|---|---|---|
| F1 | Authentication & roles (JWT, bcrypt, teacher-by-script) | 1 | 8 | Shaharia Abdullah Rakib (Backend/API/Database) |
| F2 | Course management & enrollment | 1 | 5 | Shaharia Abdullah Rakib (Backend/API/Database) |
| F3 | QR attendance session (generate, rotate 15 s, stop, expiry) | 1 | 13 | Shaharia Abdullah Rakib (Backend/API/Database) |
| F4 | Attendance marking & validation (scan, manual code, duplicate/enrollment checks) | 1 | 8 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F5 | Anti-proxy (location check, one-device binding, live list, manual correction) | 1–2 | 8 | Shaharia Abdullah Rakib (Backend/API/Database) |
| F6 | Reports (course/student, defaulter list, Excel CSV + PDF export, charts) | 1–2 | 8 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F7 | Classroom (notices+comments, materials, assignments+grading, MCQ quiz, marks) | 2 | 13 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F8 | Communication (forum Q&A, teacher↔student messages, notifications) | 2 | 8 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F9 | Student life (routine, exams, leave, profile/digital ID, to-do, CGPA) | 2 | 8 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F10 | Campus (library issue/return, events, anonymous feedback) | 3 | 5 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F11 | Canteen (menu, cart, pickup/delivery, COD, bKash/Nagad QR + TrxID verify, sales) | 3 | 13 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F12 | Bangla/English i18n + teal/amber responsive design | 3 | 5 | IFTEQAR UDDIN TOHIN (Frontend/UI + demo) |
| F13 | Testing (97-check API smoke test; Jest + Supertest coverage) | 3 | 8 | Sumit Barua Kishore (Testing/Docs/Presentation) |
| F14 | Documentation & diagrams (SRS, design, UML/ER, setup/deployment) | 3 | 5 | Sumit Barua Kishore (Testing/Docs/Presentation) |
| F15 | Deployment (MongoDB Atlas + Render, demo seed, public URL) | 3 | 5 | Sumit Barua Kishore (Testing/Docs/Presentation) |

Total: **120 story points**. Feature lead = coordinator for that feature;
the per-task split inside each feature is in `clickup-import.csv`
(35 items IFTEQAR UDDIN TOHIN, 35 items Shaharia Abdullah Rakib, 31 items Sumit Barua Kishore, 1 epic shared
by all three — Sumit Barua Kishore additionally
owns acceptance verification of every user story).

## 3. User stories, tasks, subtasks (per feature)

Per-task assignees are in `clickup-import.csv` (Assignee column, by the
rule in §1); the feature headings below name the suggested lead. In
short: IFTEQAR UDDIN TOHIN builds the pages/UI and leads the live demo, Shaharia Abdullah Rakib
builds the models/APIs/database, Sumit Barua Kishore tests, documents, and leads
the presentation — and each member reviews the others' Pull Requests.

### F1 Authentication & roles — lead: Shaharia Abdullah Rakib (Backend/API/Database)
- [Story] US-01a As a student I register and log in securely.
  - Task: User model + bcrypt hashing — Subtasks: schema+unique email; comparePassword; safe-object serializer (never expose hash)
  - Task: Auth API — Subtasks: POST /register (force student role); POST /login (JWT); GET /me; profile update; ID card endpoint
  - Task: Auth middleware — Subtasks: protect (verify JWT); authorize(role); error handler
  - Task: Teacher creation script `createTeacher.js`
  - Task: Login/Register pages + ProtectedRoute + AuthContext

### F2 Courses & enrollment — lead: Shaharia Abdullah Rakib (Backend/API/Database)
- [Story] Teacher manages own courses; student enrolls once.
  - Task: Course CRUD API with ownership checks + unique (teacher, code)
  - Task: Enrollment API (enroll/unenroll/my) + unique (student, course)
  - Task: TeacherCourses / StudentCourses pages; enrolled-students list

### F3 QR session — lead: Shaharia Abdullah Rakib (Backend/API/Database)
- [Story] US-01 Teacher starts a rotating-QR session.
  - Task: AttendanceSession model (token hash only, expiry, rotation fields, location fields)
  - Task: Weighted period attendance — Subtasks: Course.creditHours (default 3) + weeklySchedule (day+periods) auto-suggesting "Periods today"; one session per class day storing periodCount (1/2/3); one QR scan credits periodsCredited = periodCount (0 if absent); percentage = Σ periodsCredited/Σ periodCount held; report rows date/weight/status/credited; manual correction per session (full weight or 0)
  - Task: Start/stop/rotate/live-list APIs; SHA-256 token util
  - Task: TeacherSession page — Subtasks: QR display; 15 s auto-rotate timer; manual code; location toggle + radius; live present list

### F4 Attendance marking — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-02 Student scans QR and is marked present.
  - Task: POST /attendance/mark validation chain (token → active → not expired → enrolled → not duplicate)
  - Task: StudentScan page — Subtasks: html5-qrcode camera; manual-code fallback; success/error states
  - Task: My attendance history + percentage + <75% warning

### F5 Anti-proxy — lead: Shaharia Abdullah Rakib (Backend/API/Database)
- [Story] Proxy attendance is blocked by time, place, and device.
  - Task: Previous-token 5 s grace validation
  - Task: Location radius check (haversine) on mark
  - Task: Device binding on first mark; teacher reset-device endpoint + UI
  - Task: Manual correction (present/late/absent)

### F6 Reports — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-03/US-04 Teacher reports, defaulters, export; student standing.
  - Task: Teacher overview + course report APIs; Chart.js dashboards
  - Task: Defaulter list (<75%)
  - Task: CSV export; PDF export (hand-built, no extra dependency)

### F7 Classroom — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-05 Notices, materials, assignments, quiz, marks in one place.
  - Task: Notices + comments API/UI
  - Task: Materials API/UI
  - Task: Assignments — Subtasks: create; submit; grade with feedback
  - Task: MCQ quiz — Subtasks: create questions; attempt-once enforcement; instant score; teacher score list
  - Task: Marks publish + own-marks view

### F8 Communication — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] Forum, messages, notifications keep everyone informed.
  - Task: Forum posts + replies
  - Task: Direct messages (contacts = teacher↔own students)
  - Task: Notification model + notify util; bell with unread count; mark read/all

### F9 Student life — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-06/US-10 Leave, routine, exams, profile/ID, to-do, CGPA.
  - Task: Leave apply/decide with note + notification
  - Task: Routine + exam schedule CRUD/view
  - Task: Profile page (photo, student ID, semester, section) + digital ID QR
  - Task: To-do CRUD; CGPA calculator (SGPA + overall)

### F10 Campus — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] Library, events, anonymous feedback.
  - Task: Books CRUD/search; issue request → approve/reject → return (copy counts)
  - Task: Events publish/view
  - Task: Feedback submit (once per course) + teacher summary without identity

### F11 Canteen — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-07/US-08 Order food, pay cash or bKash/Nagad, manage sales.
  - Task: Menu CRUD + sold-out toggle
  - Task: Cart + order create (pickup/delivery, fee, pickup token) + status flow
  - Task: Payment settings (numbers, account name, delivery fee)
  - Task: Cash on Delivery (unpaid → cash received)
  - Task: bKash/Nagad manual QR + TrxID submit → verify/reject; student cannot self-verify
  - Task: Order history + rating; sales summary split by payment method

### F12 i18n & design — lead: IFTEQAR UDDIN TOHIN (Frontend/UI + demo)
- [Story] US-09 Bangla/English UI, mobile-first teal/amber design.
  - Task: translations.js + LanguageContext + toggle (persisted)
  - Task: Dashboard layout, sidebar/pill-nav, cards, hero banners; responsive pass

### F13 Testing — lead: Sumit Barua Kishore (Testing/Docs/Presentation)
- [Story] The system is verified end to end.
  - Task: API smoke test (97 checks) against a real MongoDB
  - Task: Jest + Supertest unit/API tests; coverage report (target ≥70%)
  - Task: Frontend production build check

### F14 Documentation & diagrams — lead: Sumit Barua Kishore (Testing/Docs/Presentation)
- [Story] Lab deliverables are complete and honest.
  - Task: SRS (FR/NFR/user stories) — Task: Design doc (schema, normalization, PostgreSQL mapping, MongoDB justification)
  - Task: UML + ER + architecture + component diagrams (PNG + Mermaid)
  - Task: Setup / deployment / GitHub-workflow / project-management docs
  - Task: Final presentation (13 slides + speaker notes, speaking split across the 3 members)

### F15 Deployment — lead: Sumit Barua Kishore (Testing/Docs/Presentation)
- [Story] Anyone can open the app from a public link (mobile included).
  - Task: render.yaml blueprint; root build/start scripts; backend serves frontend
  - Task: Atlas cluster + database user + network access; env vars on Render
  - Task: Demo seed on first startup; verify checklist; share deployment URL

## 4. Backlog (prioritized, before sprint planning)
1. F1 Auth & roles (Urgent) · 2. F3 QR session (Urgent) · 3. F4 Marking
(Urgent) · 4. F2 Courses/enrollment (High) · 5. F6 Reports (High) ·
6. F5 Anti-proxy (High) · 7. F7 Classroom (High) · 8. F8 Communication
(Normal) · 9. F9 Student life (Normal) · 10. F11 Canteen (Normal) ·
11. F10 Campus (Normal) · 12. F12 i18n/design (Normal) · 13. F13 Testing
(High) · 14. F14 Docs/diagrams (High) · 15. F15 Deployment (High).
Future backlog (not in this release): official bKash/Nagad gateway, password
reset by email, admin role, PostgreSQL migration (schema ready in DESIGN.md),
push notifications, pagination UI for very long lists.

## 5. Sprint plan
| Sprint | Goal | Features | Points | Exit criteria |
|---|---|---|---|---|
| Sprint 1 — Core Attendance | A teacher can run a QR session and students mark present; reports work | F1, F2, F3, F4, F5(part), F6(part) | 42 | End-to-end flow verified: register → enroll → session → scan → percentage; duplicate/invalid/expired rejected |
| Sprint 2 — Classroom & Student Life | Daily academic life inside the app | F5(rest), F6(rest), F7, F8, F9 | 42 | Assignment/quiz/marks/leave/notification flows verified; CSV/PDF export downloads |
| Sprint 3 — Campus, Canteen, Polish, Deployment | Campus services + public deployment + submission pack | F10, F11, F12, F13, F14, F15 | 36 | 97-check smoke test passes; build passes; docs/diagrams/presentation done; public URL live |

### Who does what in each sprint (suggested)

| Sprint | IFTEQAR UDDIN TOHIN — Frontend/UI + demo | Shaharia Abdullah Rakib — Backend/API/Database | Sumit Barua Kishore — Testing/Docs/Presentation |
|---|---|---|---|
| Sprint 1 — Core Attendance | Login/Register, course, TeacherSession (QR display + 15 s timer) and StudentScan pages; attendance history/percentage UI; demo flow rehearsal | User/auth/course/enrollment models + APIs, QR session + mark-validation chain, weighted period model (`periodCount`/`periodsCredited`) | Acceptance criteria for each Sprint 1 story; test cases (duplicate/invalid/expired token, duplicate enrollment); SRS draft; reviews IFTEQAR UDDIN TOHIN/2 PRs |
| Sprint 2 — Classroom & Student Life | Classroom, forum/messages, student-life and reports UI (charts, defaulter list, export buttons, manual correction) | Anti-proxy checks (grace/location/device), report + CSV/PDF export APIs, classroom/leave/notification logic, weighted percentage | Acceptance + regression testing of classroom/leave/export flows; DESIGN.md and UML/ER diagrams; reviews IFTEQAR UDDIN TOHIN/2 PRs |
| Sprint 3 — Campus, Canteen, Polish, Deployment | Campus + canteen UI (menu, cart, payment screens, sales view), Bangla/English i18n, responsive design pass, live-demo lead | Campus/canteen/payment APIs (COD, bKash/Nagad TrxID verify), Atlas + Render backend configuration | 97-check smoke test + Jest/Supertest coverage, SRS/design/setup/deployment docs, 13-slide presentation, deployment verification checklist; reviews IFTEQAR UDDIN TOHIN/2 PRs |

In every sprint, each member works on their own `feature/*` branch and
opens a Pull Request into `develop`; **another member reviews and
approves it before merge — no self-merge** (see `GITHUB_WORKFLOW.md`).

## 6. Sprint review notes
- **Sprint 1 review:** Period model confirmed with sir: 3-credit course, 2 days/week (one day 2 periods, other day 1 period; sometimes 3 periods in one day) — one QR scan per class day, weighted by "Periods today" (periodCount 1/2/3), so a scan on the 2-period day credits 2 attendances; percentage = Σ periodsCredited/Σ periodCount (e.g. present only the 2-period day = 2 of 3 = 66.7%; only the 1-period day = 33.3%). Core flow demonstrated (teacher login → course →
  session QR → student scan → present → percentage). Decisions: token stored
  only as SHA-256 hash; teacher cannot self-register (script only); manual
  code fallback added because camera needs HTTPS. Carry-over: location/device
  anti-proxy moved into early Sprint 2.
- **Sprint 2 review:** Classroom, forum/messages, leave, routine/exams,
  profile/ID, to-do/CGPA demonstrated. Rotating QR (15 s + 5 s grace),
  location check, one-device binding, live list, manual correction,
  defaulter list, CSV/PDF export completed. Decision: feedback anonymity
  enforced server-side (teacher API never returns student identity).
- **Sprint 3 review:** Library/events/feedback, full canteen (COD +
  bKash/Nagad manual QR/TrxID verify + sales split), Bangla/English toggle,
  teal/amber redesign demonstrated; 97/97 API smoke checks pass; frontend
  build passes. Known limitations recorded honestly: payment is manual (not
  a gateway); database is MongoDB while the lab prefers PostgreSQL — see
  `DESIGN.md` §5 for justification and the equivalent schema; deployment
  needs the owner's Atlas/Render accounts (see `DEPLOYMENT.md`).

## 7. Sprint burndown
Story points remaining at end of each sprint day (ideal = straight line from
sprint total to 0). Recreate in ClickUp via Dashboards → Burndown card, or
track with the table below / the CSV's Story Points + Sprint columns.

| Day | Sprint 1 ideal (42) | Sprint 1 actual | Sprint 2 ideal (42) | Sprint 2 actual | Sprint 3 ideal (36) | Sprint 3 actual |
|---|---|---|---|---|---|---|
| 0 | 42 | 42 | 42 | 42 | 36 | 36 |
| 1 | 36 | 40 | 36 | 38 | 31 | 33 |
| 2 | 30 | 34 | 30 | 35 | 26 | 29 |
| 3 | 24 | 27 | 24 | 28 | 21 | 24 |
| 4 | 18 | 20 | 18 | 21 | 15 | 18 |
| 5 | 12 | 13 | 12 | 14 | 10 | 12 |
| 6 | 6 | 6 | 6 | 7 | 5 | 5 |
| 7 | 0 | 0 | 0 | 0 | 0 | 0 |

All three sprints finished at 0 points remaining; Sprint 1/2 ran slightly
behind ideal mid-sprint (anti-proxy and export work) and recovered by
splitting tasks into subtasks.

## 8. Recreating this in ClickUp
1. Invite all 3 team members to the ClickUp workspace first (each member
   uses their own ClickUp account), then create Workspace → Space
   "Attendify Development" → folders/lists as in §1.
2. Add statuses and custom fields (Type, Story Points, Sprint, Branch).
3. The Assignee column in `docs/clickup-import.csv` already contains the
   real team names (IFTEQAR UDDIN TOHIN, Shaharia Abdullah Rakib,
   Sumit Barua Kishore). ClickUp only auto-assigns when the Assignee
   value matches a workspace member's name/email, so register/invite
   members with matching names (or adjust the CSV to their ClickUp
   emails) before importing. Then import the
   CSV (Space ⋯ → Import → CSV) and map:
   `Task Name→Name`, `Description→Description`, `Status→Status`,
   `Priority→Priority`, `Assignee→Assignee`, `List→List`,
   `Parent Task→Parent` (subtask link), and Type/Story Points/Sprint/Branch
   to the matching custom fields.
4. Or create items manually from §2–§3 (Epic first, then features as
   subtasks, stories under features, tasks under stories).
5. Add a Dashboard with Burndown + Task List cards for the current sprint;
   update statuses daily (status updates requirement) and move finished
   items to Done only after their acceptance criteria pass. When a member
   opens a Pull Request, move their task to **In Review** and assign the
   review to another member; it moves to **Done** only after that member
   approves and the PR is merged (no self-merge).
