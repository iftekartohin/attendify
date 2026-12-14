# IFTEQAR UDDIN TOHIN — C241073 — Frontend / UI + Live Demo

Department of CSE, IIUC · Attendify (Smart Campus Platform)

## My responsibilities

- Build every screen the teacher and student see (React + Tailwind CSS).
- Make the design unique and easy: deep teal/emerald + warm amber + cream.
- Bangla + English language toggle on every page.
- QR scan screen for students and QR session screen for teachers.
- Canteen screens (menu, cart, checkout, payment QR, order status).
- Pagination UI on long lists, responsive layout for mobile and desktop.
- Lead the live demo in front of sir.

## Modules / features I own (mapped to real files)

| Module | What it does | Files |
|---|---|---|
| Login / Register pages | Teacher/student login, student registration, language toggle | `frontend/src/pages/Login.jsx`, `Register.jsx` |
| Teacher pages | Dashboard, my courses, QR session, reports with charts | `TeacherDashboard.jsx`, `TeacherCourses.jsx`, `TeacherSession.jsx`, `TeacherReports.jsx` |
| Student pages | Dashboard, courses + enroll, QR scan, history + percentage | `StudentDashboard.jsx`, `StudentCourses.jsx`, `StudentScan.jsx`, `StudentHistory.jsx` |
| QR scan UI | Camera scanning (`html5-qrcode`) + manual code fallback | `frontend/src/components/QrScanner.jsx`, `pages/StudentScan.jsx` |
| Classroom UI | Notice, materials, assignments, MCQ quiz, marks, forum tabs | `pages/Classroom.jsx` |
| Canteen UI | Menu, cart, Cash on Delivery / bKash / Nagad QR checkout, TrxID submit, order tracking, payment settings | `pages/Canteen.jsx` |
| Campus + student life UI | Library, events, routine/exams, leave, notifications, messages, profile/digital ID, to-do + CGPA tools | `pages/Campus.jsx`, `Routine.jsx`, `Leave.jsx`, `Notifications.jsx`, `Messages.jsx`, `Profile.jsx`, `Tools.jsx` |
| Design system | Teal/amber theme, gradient hero, sidebar + mobile pill navigation, stat cards, badges | `frontend/src/layouts/DashboardLayout.jsx`, `components/StatCard.jsx`, `components/Alert.jsx`, Tailwind classes in all pages |
| Bangla/English i18n | “বাংলা \| English” switcher, choice saved in browser, ~460 Bangla entries | `frontend/src/i18n/translations.js`, `context/LanguageContext.jsx`, `components/LanguageToggle.jsx` |
| Pagination UI | Page buttons on courses, notifications, canteen, library, history | `frontend/src/components/Pagination.jsx` |
| App plumbing | Auth state, protected routes, API calls (Axios), safe browser storage | `context/AuthContext.jsx`, `routes/ProtectedRoute.jsx`, `services/api.js`, `services/storage.js`, `services/useCourses.js`, `components/CoursePicker.jsx` |

## Key files to open if sir asks “show your code”

1. `frontend/src/pages/StudentScan.jsx` — scan page + manual code.
2. `frontend/src/pages/TeacherSession.jsx` — “Periods today” (1/2/3) + QR display.
3. `frontend/src/i18n/translations.js` — Bangla text dictionary.
4. `frontend/src/layouts/DashboardLayout.jsx` — sidebar, mobile menu, language toggle.
5. `frontend/src/components/Pagination.jsx` — reusable pagination.

## What I will show sir (live demo, ~5 minutes)

1. Login page → tap **বাংলা**, show the page changes language, tap back to English.
2. Teacher login (`teacher@attendify.demo`) → dashboard, my courses.
3. **QR Session** → course CSE-2101 → **Periods today = 2** → Generate QR Code.
   Say: “One scan today counts as 2 attendances, because today has 2 periods.”
4. Logout → student login → **Scan QR** → scan (or paste the code) → Mark Present.
5. Student history → show 2 credited periods and the percentage.
6. Canteen → add item to cart → checkout → show Cash on Delivery and bKash QR options.
7. Resize / use mobile view → show the pill navigation works on a phone.

## Likely viva questions (short answers)

1. **Why React?** — It builds the UI from reusable components, so one
   component (like Pagination) is used on many pages.
2. **What is a component?** — A small reusable piece of UI, e.g.
   `StatCard.jsx` shows one number card everywhere.
3. **How does routing work?** — React Router changes the page without
   reloading; `ProtectedRoute.jsx` blocks pages when not logged in.
4. **How does the frontend talk to the backend?** — Axios calls in
   `services/api.js` send requests to `/api/...` with the JWT token.
5. **How does QR scanning work?** — `html5-qrcode` opens the camera and
   reads the code; if the camera fails, the student types the code manually.
   Camera needs HTTPS, so it works on the deployed link, not from a file.
6. **How did you make Bangla/English?** — English text is the key,
   `translations.js` gives the Bangla text, `t()` shows the chosen language.
   The choice is saved in the browser.
7. **What is pagination and why?** — Long lists are shown page by page
   (e.g. 10 items), so the page stays fast and easy to read.
8. **How is it responsive?** — Tailwind classes change layout by screen
   size; on mobile the sidebar becomes a top pill menu.
9. **Where is the token stored?** — In browser storage through a safe
   wrapper (`services/storage.js`); it is sent with every API request.
10. **What happens if the API fails?** — The page shows an error alert
    (`Alert.jsx`) instead of breaking; loading states show while waiting.

## GitHub branch + PR plan (mine)

- My branches: `feature/attendance-marking`, `feature/reports`,
  `feature/classroom`, `feature/canteen`, `feature/i18n-design`.
- I commit only frontend files on my branches, open a PR into `develop`,
  and Rakib or Kishore reviews it before merge.
- I review Kishore's PRs (testing/docs) in return.

## ClickUp tasks summary (mine)

- 35 assigned tasks (+1 shared epic) in `docs/clickup-import.csv`.
- Areas: all pages/UI, design + i18n, QR scan/session screens, canteen
  screens, pagination UI, responsive pass, live-demo preparation.
- Sprints: Sprint 1 core screens, Sprint 2 classroom/student-life UI,
  Sprint 3 campus/canteen UI + design polish + demo lead.

## Update (2026-12-14, live site)
- Separate Canteen Manager login (`canteen@attendify.demo` / `Canteen123`) opens only the canteen pages; role-based landing is in `frontend/src/services/roleHome.js`.
- Delivery charge ৳20 (pickup free), stock-left display, auto Sold Out in the canteen UI.
- Live: https://attendify-0z1y.onrender.com · Code: https://github.com/iftekartohin/attendify
