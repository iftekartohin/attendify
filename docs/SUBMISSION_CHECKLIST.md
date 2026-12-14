# Attendify — Final Submission Checklist

Software Engineering Lab requirements mapped to evidence in this repository.
Team (CSE, IIUC): IFTEQAR UDDIN TOHIN (C241073) · Shaharia Abdullah Rakib
(C241047) · Sumit Barua Kishore (C241063R).

## Requirement-by-requirement status

| # | Requirement (lab PDF) | Status | Evidence |
|---|------------------------|--------|----------|
| 1 | Frontend React/Next.js | ✅ Done | React + Vite + Tailwind, `frontend/` |
| 2 | Responsive design | ✅ Done | Mobile-first layouts, mobile pill navigation |
| 3 | Reusable components | ✅ Done | `frontend/src/components/` (Pagination, StatCard, QrScanner, LanguageToggle, …) |
| 4 | Form validation | ✅ Done | Frontend + backend validation |
| 5 | State management | ✅ Done | React Context (Auth, Language) |
| 6 | API integration | ✅ Done | Axios service layer, `frontend/src/services/api.js` |
| 7 | Error handling | ✅ Done | Central error handler, alert UI |
| 8 | Loading states | ✅ Done | Loading indicators on data pages |
| 9 | Pagination | ✅ Done | `?page=&limit=` on 21 list endpoints + pagination UI (courses, notifications, canteen, library, attendance history); see `docs/API.md` |
| 10 | Backend Node.js + Express | ✅ Done | `backend/` |
| 11 | REST API | ✅ Done | ~86 endpoints, `docs/API.md` |
| 12 | Authentication | ✅ Done | JWT login/register, teacher created via secure script |
| 13 | Authorization | ✅ Done | Teacher/student role guards, own-course/own-data checks |
| 14 | Input validation | ✅ Done | Server-side validation in controllers |
| 15 | API documentation | ✅ Done | `docs/API.md` |
| 16 | Database PostgreSQL (preferred) / MySQL | ⚠️ **Decision needed from sir** | App uses **MongoDB/Mongoose**. Justification + equivalent PostgreSQL schema + mapping table in `docs/DESIGN.md`. Do not submit claiming PostgreSQL. |
| 17 | ER diagram | ✅ Done | `docs/diagrams/er.png` (+ `er.mmd`) |
| 18 | Relationship design / normalization | ✅ Done | `docs/DESIGN.md` (1NF–3NF discussion, snapshot exceptions) |
| 19 | SRS document | ✅ Done | `docs/SRS.md` (FR-01…FR-46, NFR-01…NFR-15) |
| 20 | Functional / non-functional requirements | ✅ Done | In `docs/SRS.md` |
| 21 | User stories | ✅ Done | US-01…US-10 with acceptance criteria in `docs/SRS.md` |
| 22 | Use Case diagram | ✅ Done | `docs/diagrams/use-case.png` (+ `.mmd`) |
| 23 | Class diagram | ✅ Done | `docs/diagrams/class.png` (+ `.mmd`) |
| 24 | Activity diagram | ✅ Done | `docs/diagrams/activity-attendance.png` (+ `.mmd`) |
| 25 | Sequence diagram | ✅ Done | `docs/diagrams/sequence-qr-attendance.png` (+ `.mmd`) |
| 26 | Database schema | ✅ Done | `docs/DESIGN.md` (24 collections) |
| 27 | System Architecture diagram | ✅ Done | `docs/diagrams/system-architecture.png` (+ `.mmd`) |
| 28 | Component diagram | ✅ Done | `docs/diagrams/component.png` (+ `.mmd`) |
| 29 | ClickUp (Epic/Feature/Story/Task/Subtask, backlog, sprints, burndown) | 🟡 Ready to recreate | Plan + import file ready: `docs/PROJECT_MANAGEMENT.md`, `docs/clickup-import.csv` (102 tasks assigned across the three team members). **Workspace itself must be created by the team** (needs ClickUp accounts). |
| 30 | GitHub repo, main/develop/feature branches | 🟡 Ready to push | Workflow + exact commands: `docs/GITHUB_WORKFLOW.md`, PR template `.github/pull_request_template.md`. **Repo creation/push/PRs need team GitHub logins.** |
| 31 | Pull requests + code review | 🟡 Process defined | Each member own `feature/*` branch, PR reviewed by another member, no self-merge (`docs/GITHUB_WORKFLOW.md`). Real PRs happen after push. |
| 32 | Jest + Supertest tests | ✅ Done | 7 suites, **87/87 tests pass** (`cd backend && npm test`) |
| 33 | Coverage ≥ 70% (80%+ preferred) | ✅ Done | **Lines 97.22%**, statements 94.49%, functions 97.45%, branches 80.90% — `docs/TEST_COVERAGE_REPORT.md` |
| 34 | JWT authentication | ✅ Done | `backend/middleware/auth.js`, `backend/utils/token.js` |
| 35 | Password hashing | ✅ Done | bcrypt |
| 36 | SQL/NoSQL injection protection | ✅ Done | `backend/middleware/sanitize.js` rejects `$`-operators/dotted keys/prototype pollution; search regex escaped; tested |
| 37 | Rate limiting | ✅ Done | `express-rate-limit`: auth 50/15 min/IP, general API 1000/15 min/IP (env-tunable) |
| 38 | CORS configuration | ✅ Done | `backend/app.js` (`CLIENT_URL`) |
| 39 | README / setup / deployment guides | ✅ Done | `README.md`, `docs/SETUP.md`, `docs/DEPLOYMENT.md`, `start-windows.bat` |
| 40 | Source code | ✅ Done | `attendify.zip` (frontend + backend + docs) |
| 41 | Deployment URL | 🟡 Prepared, pending logins | Render blueprint `render.yaml` + Atlas guide in `docs/DEPLOYMENT.md`; needs team GitHub/Atlas/Render sign-in |
| 42 | Final presentation | ✅ Done | `docs/Attendify-Final-Presentation.pptx` (13 slides, speaker notes, 3-member speaker split) |

## Member-wise separate work (sir's instruction)

- Overview: [`member-work/README.md`](member-work/README.md)
- IFTEQAR UDDIN TOHIN (C241073, Frontend/UI + demo):
  [`member-work/TOHIN-C241073-Frontend.md`](member-work/TOHIN-C241073-Frontend.md)
  + code package `attendify-tohin-frontend.zip`
- Shaharia Abdullah Rakib (C241047, Backend/API/Database):
  [`member-work/RAKIB-C241047-Backend.md`](member-work/RAKIB-C241047-Backend.md)
  + code package `attendify-rakib-backend.zip`
- Sumit Barua Kishore (C241063R, Testing/Documentation/Presentation):
  [`member-work/KISHORE-C241063R-Testing-Docs.md`](member-work/KISHORE-C241063R-Testing-Docs.md)
  + code package `attendify-kishore-testing-docs.zip`

## Period/credit attendance rule (sir's instruction)

- Course = 3 credits (`creditHours`, default 3), classes 2 days/week:
  one day 2 periods, other day 1 period; sometimes 3 periods in one day.
- **One QR scan per class day.** Teacher selects "Periods today" (1/2/3,
  auto-suggested from the course weekly pattern). Session stores
  `periodCount` (weight); one scan credits `periodsCredited = periodCount`.
- Percentage = Σ credited periods ÷ Σ period weights held × 100
  (late counts as present). Example: week 2 + 1 = 3; present only on the
  2-period day = 66.7%; only on the 1-period day = 33.3%; 3-period day,
  one scan = 3 attendances.

## Remaining items only the team can finish

1. Create ClickUp workspace, invite all three members, import
   `docs/clickup-import.csv` (assignees are the real team names; they must
   match the members' ClickUp accounts/emails to auto-assign).
2. Create GitHub repo, invite collaborators, push, create `develop` +
   `feature/*` branches, open/review PRs per `docs/GITHUB_WORKFLOW.md`.
3. Sign in to MongoDB Atlas + Render and deploy (`docs/DEPLOYMENT.md`) to get
   the public deployment URL; set real bKash/Nagad numbers in Canteen →
   Payment Settings.
4. Confirm with sir whether MongoDB is acceptable, or whether PostgreSQL
   migration is required (`docs/DESIGN.md` has the justification + equivalent
   PostgreSQL schema to show him).
