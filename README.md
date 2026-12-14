# Attendify — Smart Campus Platform (QR Attendance + Classroom + Canteen)

A complete, beginner-friendly MERN Stack application. It started as a QR
attendance system and now also includes a classroom (notices, materials,
assignments, quizzes, marks, forum), routine/exams, leave applications,
notifications, messages, a library, campus events, student tools and a campus
canteen with food ordering. Teachers manage their own courses; students see
only their enrolled courses and their own data. No fake/hardcoded data —
everything is stored in MongoDB and served through real backend APIs.

## Team

Software Engineering Lab project by 3 students of CSE, IIUC:

| Name | Student ID | Role |
|---|---|---|
| IFTEQAR UDDIN TOHIN | C241073 | Frontend / UI + live demo |
| Shaharia Abdullah Rakib | C241047 | Backend / API / Database |
| Sumit Barua Kishore | C241063R | Testing / Documentation / Presentation |

Member-wise work showcase (who did what, files, demo part, viva Q&A):
[`docs/member-work/README.md`](docs/member-work/README.md) —
[Tohin](docs/member-work/TOHIN-C241073-Frontend.md) ·
[Rakib](docs/member-work/RAKIB-C241047-Backend.md) ·
[Kishore](docs/member-work/KISHORE-C241063R-Testing-Docs.md).
Separate code packages per member: `attendify-tohin-frontend.zip`,
`attendify-rakib-backend.zip`, `attendify-kishore-testing-docs.zip`.

## Tech Stack
- **Frontend:** React.js (Vite), Tailwind CSS, React Router DOM, Axios, Chart.js, html5-qrcode
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, bcryptjs, qrcode
- **Tools:** VS Code, Postman, Git/GitHub, MongoDB Atlas

## Features
- **Bangla + English language toggle** (বাংলা | English) on the login/register
  pages and in the app sidebar; the choice is saved in the browser and
  defaults to English. UI text across all pages is translated
  (`frontend/src/i18n/translations.js`); user-entered content (course names,
  notices, menu items) stays as entered.
- **Direct role-choice registration** — Teacher, Student and Canteen Manager each register with their own ID/email/password and enter immediately in that role (open/demo registration choice; no approval waiting)
- **Continue with Google** (optional, needs `GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID`): new Gmail = student account; existing teacher/canteen/student Gmail keeps its role. See `docs/DEPLOYMENT.md`.
- **Own ID / own email / own password** — teacher registers with Teacher ID,
  student with Student ID, canteen manager with optional Manager ID. Any user
  can change email/password from Profile. **Manage Users** (teacher-only)
  can still promote/demote accounts if needed. Many students and many
  teachers are supported; roles stay separate.
- **Course join code** — every course has a 6-character join code (teacher
  sees it in My Courses with Copy / New code; regenerating kills the old
  code). Students join from Courses → "Join course with code". The code is
  never shown in student course lists.
- JWT authentication, bcrypt password hashing, role-based protected routes, logout
- Teacher: dashboard, course create/edit/delete (own courses only), enrolled
  students, start/stop QR session with expiry, session list, course-wise and
  student-wise reports with Chart.js
- Student: dashboard, available + enrolled courses, enroll (no duplicates),
  QR camera scanning (+ manual code fallback), attendance confirmation,
  history, present/absent, percentage, low-attendance warning (< 75%)
- Attendance validation: valid token, active session, not expired, enrolled,
  not already marked — enforced on the server and by unique database indexes
- QR code contains only a random session token; the database stores only its
  SHA-256 hash

### Anti-proxy attendance
- **Rotating QR** — the QR token changes every 15 seconds, so a screenshot
  sent to a friend stops working (the previous token stays valid for a
  5-second grace period so a scan already in progress does not fail)
- **Location check (optional)** — the teacher can require students to be
  within a radius (e.g. 100 m) of the classroom; the server checks the
  student's browser geolocation and rejects marks from outside
- **One device** — a student account binds to the first device used to mark
  attendance; another device is rejected until the teacher resets the
  binding (Reports page → "Reset device")
- **Live present list** during the session, **manual correction**
  (present/late/absent), **defaulter list** (< 75%), and **Excel (CSV) +
  PDF** attendance report download per course

### Classroom & communication
- Notice board per course with comments; class materials (title + link/notes)
- Assignments with deadline, student submission (text/link), teacher marks +
  feedback; online MCQ quiz (attempt once, instant score, teacher sees scores)
- Marks/results (CT, assignment, midterm...) published per student
- Course forum Q&A (posts + replies) and teacher↔student direct messages
- Anonymous course feedback (student rates 1–5, teacher sees average/comments)

### Student life
- Class routine + exam schedule, to-do list (manual + assignment deadlines)
- Leave application (student applies, teacher approves/rejects with a note)
- Notifications (new QR session, low attendance, leave decision, notice,
  assignment, quiz, marks, message, order status) with an unread bell
- Profile page (photo, student ID, semester, section) + digital ID card with QR
- CGPA calculator (SGPA + overall CGPA)

### Campus
- Library: book list/search, student requests issue, teacher approves/returns
- Events / club notices
- **Campus Canteen:** menu with prices/photos (emoji), sold-out toggle, optional stock quantity
  (ordering decrements stock; 0 = sold out; empty = unlimited), cart,
  pre-order with pickup time, **pickup or delivery** to classroom/hostel
  (delivery charge ৳20 by default, editable in Payment Settings; pickup is free), and three payment options:
  - **Cash on Delivery** — pay cash to the rider on delivery, or at the
    counter on pickup. The order stays *unpaid* until the canteen marks
    "Cash received".
  - **bKash QR / Nagad QR (manual)** — checkout shows a QR code containing
    the canteen's number + amount + order reference, with a copy-number
    button. The customer (teacher or student) pays in the bKash/Nagad app and submits the
    Transaction ID (TrxID); the canteen verifies it and marks the order
    paid (or rejects it back to unpaid with a note). Payment status:
    `unpaid → pending_verification → paid`.
  - Only the canteen manager sets the bKash/Nagad numbers, account name and delivery
    fee in **Canteen → Payment Settings** (stored in the database). Demo
    seed uses clearly labelled placeholder numbers (`01700000000` /
    `01800000000`) — replace them with the real canteen numbers before
    accepting real payments.
  - ⚠️ This is **manual QR payment, not the official bKash/Nagad merchant
    gateway**: no money moves through this server, and payment is confirmed
    only when the canteen verifies the TrxID. For automatic confirmation you
    would integrate the official bKash Payment Gateway / Nagad PGW with
    merchant credentials.
  - Order status: Received → Preparing → Ready → Completed (pickup) or
    Received → Preparing → Out for delivery → Delivered (delivery), with an
    unpaid warning before completing an unpaid order, QR pickup token,
    order history + rating, payment badges, new-order bell notification to the
    canteen manager only, and a canteen-manager panel (separate `canteen` role — management access is canteen-manager only; teacher and student both order as customers) (menu, orders, payment verification, daily sales split by
    payment method with paid/unpaid/pending totals)
- **Design:** deep teal/emerald + warm amber palette on warm off-white,
  gradient hero banners, rounded cards with soft shadows, icon navigation,
  responsive/mobile-first layout

Attendance percentage = (Present Classes / Total Classes) × 100

## Project Structure
```
attendify/
├── frontend/
│   ├── public/
│   └── src/
│       ├── assets/      components/  context/   layouts/
│       ├── pages/       routes/      services/  (Axios API)
├── backend/
│   ├── config/      controllers/  middleware/  models/
│   ├── routes/      utils/        scripts/     tests/
│   ├── app.js       server.js     .env.example
└── docs/ROADMAP.md
```

## Database Collections
`Users` (name, email unique, passwordHash, role, status, createdAt) ·
`Courses` (courseName, courseCode, teacherId) ·
`Enrollments` (studentId, courseId, enrolledAt — unique pair) ·
`AttendanceSessions` (courseId, teacherId, startTime, endTime, status,
tokenHash, expiresAt) ·
`Attendance` (sessionId, courseId, studentId, date, status present/late/absent,
source qr/manual — unique session+student pair) ·
plus extra-module collections in `backend/models/Extras.js`: Notifications,
Leaves, Notices, Materials, Assignments, Quizzes, Marks, ForumPosts, Messages,
Routines, Exams, Todos, Books, BookIssues, Events, Feedback, MenuItems, Orders.
Users also store profile fields (studentId, semester, section, photo) and the
bound deviceId; sessions store the rotating-token hashes and optional
classroom location.

## Setup (run it yourself)

### 1. MongoDB Atlas
Create a free cluster at https://www.mongodb.com/atlas, create a database user,
allow your IP, and copy the connection string.

### 2. Backend
```bash
cd backend
npm install
cp .env.example .env     # then edit .env: MONGO_URI, JWT_SECRET
npm run dev              # http://localhost:5000  (health: /api/health)
```

### 3. Create the teacher account (secure setup — only way to make a teacher)
```bash
cd backend
node scripts/createTeacher.js "Your Teacher Name" teacher@example.com "StrongPassword"
# Canteen work is separate from teaching — create its own manager account
# (can only access canteen menu/orders/payment settings/sales):
node scripts/createCanteenManager.js "Canteen Manager" canteen@example.com "StrongPassword"
```

Demo accounts (seeded when `SEED_DEMO=true`): teacher
`teacher@attendify.demo` / `Teacher123`, student
`student@attendify.demo` / `Student123`, canteen manager
`canteen@attendify.demo` / `Canteen123`. Public registration is open by
role choice for the demo: Teacher/Student/Canteen accounts are active
immediately (no approval step).

### 4. Frontend (new terminal)
```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

### 5. Try the full flow
1. Login as teacher → **My Courses** → create a course (e.g. CSE-2101).
2. Logout → **Register** as a student → **Courses** → Enroll.
3. Login as teacher (another browser/incognito) → **QR Session** → select
   course, set expiry minutes → **Generate QR Code**.
4. As the student → **Scan QR** → open camera and scan (or type the manual
   code shown under the teacher's QR) → "Attendance marked as Present".
5. Student **Overview / My Attendance** shows percentage; teacher **Reports**
   shows student-wise present/absent/percentage and records.

> Camera scanning needs HTTPS in production (localhost works for development).

## API Summary
| Method | Endpoint | Who |
|---|---|---|
| POST | `/api/auth/register` | public role choice: teacher/student/canteen, active immediately |
| POST | `/api/auth/login` | teacher + student + canteen |
| POST | `/api/auth/google` | Google ID token → login (new Gmail = student) |
| GET | `/api/auth/me` | logged-in user |
| PUT | `/api/auth/email`, `/api/auth/password` | own account (current password required) |
| GET | `/api/users?search=&page=&limit=` | teacher (Manage Users) |
| PATCH | `/api/users/:id/role` | teacher (not own role) |
| POST | `/api/courses/:id/join-code/regenerate` | teacher, own only |
| POST | `/api/enrollments/join` `{code}` | student (rate-limited) |
| GET/POST | `/api/courses` | teacher: own / student: all; POST teacher only |
| GET/PUT/DELETE | `/api/courses/:id` | PUT/DELETE teacher, own only |
| GET | `/api/courses/:id/students` | teacher, own only |
| POST/DELETE | `/api/enrollments/:courseId` | student |
| GET | `/api/enrollments/my` | student |
| POST | `/api/sessions` `{courseId, expiresInMinutes}` | teacher |
| PATCH | `/api/sessions/:id/stop` | teacher, own only |
| GET | `/api/sessions/course/:courseId` | teacher, own only |
| POST | `/api/attendance/mark` `{token}` | student |
| GET | `/api/attendance/my` | student, own only |
| GET | `/api/attendance/course/:courseId` | teacher, own only |
| GET | `/api/reports/teacher/overview` | teacher |
| GET | `/api/reports/teacher/course/:courseId` | teacher, own only |
| GET | `/api/reports/student/overview` | student, own only |
| PUT | `/api/auth/profile`, GET `/api/auth/id-card` | logged-in user |
| POST | `/api/sessions/:id/rotate`, GET `/api/sessions/:id/live` | teacher |
| POST | `/api/attendance/manual`, `/api/attendance/reset-device/:studentId` | teacher |
| GET | `/api/reports/teacher/course/:id/defaulters` | teacher |
| GET | `/api/reports/teacher/course/:id/export.csv` / `export.pdf` | teacher |
| GET/PATCH | `/api/notifications`, `/api/notifications/read-all` | logged-in user |
| POST/GET/PATCH | `/api/leave` | student applies, teacher decides |
| GET/POST/DELETE | `/api/notices`, `/api/materials` (+ `/notices/:id/comments`) | course members; POST teacher |
| GET/POST | `/api/assignments` (+ `/:id/submit`, `/:id/grade`) | course members |
| GET/POST | `/api/quizzes` (+ `/:id/attempt`) | course members |
| GET/POST | `/api/marks` | teacher publishes, student sees own |
| GET/POST | `/api/forum` (+ `/:id/replies`) | course members |
| GET/POST | `/api/messages`, `/api/messages/contacts`, `/api/messages/:userId` | teacher↔own students |
| GET/POST/DELETE | `/api/routine`, `/api/exams` | teacher adds, members view |
| GET/POST/PATCH/DELETE | `/api/todos` | own only |
| POST/GET | `/api/feedback` | student rates, teacher summary |
| GET/POST | `/api/books`, `/api/books/:id/issue`, `/api/book-issues` | library |
| GET/POST/DELETE | `/api/events` | teacher publishes |
| GET/POST/PUT/DELETE | `/api/canteen/menu` | canteen manager manages |
| POST/GET/PATCH | `/api/canteen/orders` (+ `/:id/rate`), GET `/api/canteen/sales` | teacher + student order (own orders), canteen manager manages all |
| GET/PUT | `/api/canteen/settings` | canteen manager sets bKash/Nagad numbers + delivery fee |
| POST | `/api/canteen/payment-qr` | checkout QR (number + amount) |
| POST | `/api/canteen/orders/:id/payment` | customer (teacher/student) submits TrxID |
| PATCH | `/api/canteen/orders/:id/payment` | canteen manager verify / reject / mark cash paid |

## Testing
```bash
cd backend
npm install --no-save mongodb-memory-server
node tests/smoke.test.js
```
97 checks covering: the original auth/course/enrollment/QR/report flow, plus
rotating-token invalidation, location radius rejection, one-device binding +
teacher reset, live present list, manual correction, defaulter list, CSV/PDF
export, leave flow, notifications, notices/materials, assignment submit +
grading, quiz attempt + duplicate block, marks, forum, feedback anonymity,
messages, routine/exam/to-do, profile + ID card, library issue/return,
events, and the full canteen flow (order → status → rating → sales →
sold-out block, payment settings, Cash on Delivery + delivery fee/status,
bKash/Nagad QR + TrxID submit/verify/reject, student cannot verify own
payment, sales split by payment method).

Frontend production build check: `cd frontend && npm run build`

## Deployment notes
- Backend: Render/Railway/VPS — set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`
  (your frontend URL), `PORT`. Start command: `npm start`.
- Frontend: Vercel/Netlify — build `npm run build`, output `dist`, set
  `VITE_API_URL=https://your-backend-domain/api`. HTTPS is required for the
  camera scanner.
- Never commit `.env` files or real secrets.
