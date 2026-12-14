# Attendify — Test Coverage Report

Date: 2026-12-13 · Requirement: Jest + Supertest, minimum 70% coverage.

> **2026-12-14 update:** after adding the separate Canteen Manager role, delivery charge, new-order notification and menu stock, the suite was re-run: **7 suites, 89/89 tests pass, line coverage 97.17%**. The detailed tables below are from the 2026-12-13 run (87 tests).

## Result (exact, from the run below)

| Metric | Coverage | Covered / Total |
|---|---|---|
| **Lines** | **97.22%** | 1368 / 1407 |
| Statements | 94.49% | 1578 / 1670 |
| Functions | 97.45% | 230 / 236 |
| Branches | 80.90% | 801 / 990 |

- **Test suites: 7 passed, 7 total**
- **Tests: 87 passed, 87 total** (0 failed, 0 skipped)
- Coverage scope: `backend/controllers/**`, `backend/routes/**`,
  `backend/middleware/**`, `backend/utils/**`
  (configured in `backend/jest.config.js`, thresholds enforced:
  lines/statements/functions ≥ 70%, branches ≥ 55%).
- The standalone smoke script also passes: **104/104 checks**
  (`npm run test:smoke`, see below). It is not counted in Jest coverage.

## How to run

```bash
cd backend
npm install        # installs jest + supertest (devDependencies)
npm test           # jest --runInBand --coverage
```

- Tests run against a **real local MongoDB** test database:
  `mongodb://127.0.0.1:27099/attendify_test`
  (override with `TEST_MONGO_URI`). `tests/globalSetup.js` starts the
  bundled mongod (`~/workspace/.attendify-runtime/bin/mongod`) if it is
  not already running.
- Each suite drops the test DB and seeds its own teacher/students/course
  (`tests/helpers/testDb.js`); suites run in band so they never fight
  over the shared test database. The demo/production database is never
  touched.
- Rate limiting is skipped under `NODE_ENV=test` (the suite makes
  hundreds of requests from 127.0.0.1); the limiter itself is tested
  with its own small-limit instance (429 after the limit).
- HTML/lcov coverage output goes to `backend/coverage/` (git-ignored,
  not included in the submission zip).
- Smoke test (separate, end-to-end):
  `TEST_MONGO_URI=mongodb://127.0.0.1:27099/attendify_smoke npm run test:smoke`
  → **104 PASS, "All smoke tests passed."**
  `tests/smoke.test.js` is a standalone script; Jest only matches
  `*.jest.test.js`, so it never runs twice.

## Test suites

| File | Covers |
|---|---|
| `tests/auth.jest.test.js` | Register (role forced to student, duplicate 409, validation), login (wrong password, inactive), `/me`, profile + photo validation, ID card QR, health/404 |
| `tests/courses.jest.test.js` | Course CRUD + ownership, duplicate code 409, teacher/student lists, enrolled students, enroll/unenroll/duplicate |
| `tests/attendance.jest.test.js` | QR session lifecycle, rotating token + grace, expired/stopped sessions, location check, one-device binding + reset, manual correction, reports, CSV/PDF exports |
| `tests/classroom.jest.test.js` | Notifications, leave flow, notices/comments, materials, assignments + grading, quiz (answers hidden, one attempt), marks, forum, anonymous feedback, messages rules, routine/exams, to-dos |
| `tests/campus-canteen.jest.test.js` | Library search (regex-escaped), issue/approve/return/reject, events, menu CRUD, payment settings, Cash on Delivery, bKash/Nagad QR + TrxID verify/reject, sales split, sold-out |
| `tests/security-pagination.jest.test.js` | Pagination API + units, NoSQL injection rejection (`$gt` body/query, dotted keys, `__proto__`), rate limiter 429 + env switches, token/distance/error-handler units |
| `tests/periods.jest.test.js` | Weighted periods: credit + weekly pattern validation, pattern auto-suggest, 2-period scan = 2, 1-period = 1, 3-period day = 3, mixed week 66.67% / 33.33%, defaulter weighted %, manual correction full weight/0, extra same-day session, CSV period columns |

## Per-file coverage (lines)

| File | % Lines | % Branch | % Funcs |
|---|---|---|---|
| controllers/attendanceController.js | 89.00 | 89.55 | 100 |
| controllers/authController.js | 90.90 | 88.67 | 100 |
| controllers/campusController.js | 99.23 | 81.93 | 94.87 |
| controllers/classroomController.js | 99.72 | 75.71 | 95.06 |
| controllers/courseController.js | 95.60 | 84.93 | 100 |
| controllers/enrollmentController.js | 88.46 | 100 | 100 |
| controllers/reportController.js | 95.31 | 66.66 | 100 |
| controllers/sessionController.js | 94.94 | 82.60 | 100 |
| middleware/auth.js | 94.73 | 90.00 | 100 |
| middleware/errorHandler.js | 100 | 90.00 | 100 |
| middleware/rateLimit.js | 100 | 80.00 | 100 |
| middleware/sanitize.js | 100 | 100 | 100 |
| routes/* (7 files) | 100 | 100 | 100 |
| utils/notify.js | 100 | 16.66 | 100 |
| utils/pagination.js | 100 | 93.93 | 100 |
| utils/period.js | 97.05 | 85.00 | 100 |
| utils/token.js | 90.90 | 50.00 | 100 |

Uncovered lines are almost entirely `catch (error) { next(error); }`
error-forwarding paths and defensive fallbacks — no feature logic is
untested. Branch coverage is lower mainly from `||`/`??` defaults for
legacy records (e.g. sessions created before weighted periods).

## Notes / limitations

- Frontend has no unit-test suite; it is verified by production build
  (`npm run build`) and a jsdom click-through of the single-file preview
  (login → courses pagination → QR Session "Periods today" → canteen /
  library pagination), 12/12 checks passed.
- Tests need a local MongoDB on port 27099 (or `TEST_MONGO_URI`);
  `mongodb-memory-server` is not bundled.
