# Attendify — Module Roadmap & Testing Checklist

Work module by module. Test each module, then confirm before the next.

- [x] Step 1: Project folder structure
- [x] Step 2: Configure frontend (Vite + React + Tailwind) and backend (Express)
- [x] Step 3: Connect MongoDB (Atlas)
- [x] Step 4: Database models (User, Course, Enrollment, AttendanceSession, Attendance)
- [x] Step 5: Authentication (student register, teacher/student login, JWT, bcrypt, logout)
- [x] Step 6: Role-based authorization + protected routes
- [x] Step 7: Teacher Dashboard
- [x] Step 8: Student Dashboard
- [x] Step 9: Course management (teacher: own courses only)
- [x] Step 10: Student enrollment (no duplicate enrollment)
- [x] Step 11: QR code generation (random token, hash in DB, expiry, stop session)
- [x] Step 12: QR code scanning (html5-qrcode, mobile camera, HTTPS in production)
- [x] Step 13: Attendance validation (valid/active/not expired/enrolled/not duplicate)
- [x] Step 14: Attendance reports + Chart.js (percentage = present / total x 100)
- [x] Step 15: Frontend-backend integration
- [x] Step 16: Full testing
- [x] Step 17: Fix errors and prepare deployment

## Final Testing Checklist
- [x] Student registration and login
- [x] Teacher login (teacher cannot self-register)
- [x] Role permissions (student cannot open teacher pages/APIs, and vice versa)
- [x] Course creation / edit / delete (own courses only)
- [x] Student enrollment + duplicate enrollment blocked
- [x] QR generation, scanning, token expiration, invalid token rejected
- [x] Duplicate attendance in the same session blocked
- [x] Attendance percentage calculation
- [x] Teacher and student report access (own data only)

## Verification (2026-12-13)
- Backend syntax check: OK
- API smoke test (real MongoDB): 18/18 checks passed
- Frontend production build (`npm run build`): OK
