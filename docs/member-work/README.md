# Attendify — Member-wise Work Showcase

Software Engineering Lab project, Department of CSE, IIUC.
Sir asked each member to show his **separate work**. This folder explains
who did what, which files prove it, and what each member will show and say.

## Overview

| Member | Student ID | Area | Modules owned | Main files / folders | GitHub branches | ClickUp tasks | Presentation slides | Demo part |
|---|---|---|---|---|---|---|---|---|
| **IFTEQAR UDDIN TOHIN** | C241073 | Frontend / UI + live demo | All React pages, teal/amber design, Bangla/English i18n, QR scan UI, teacher QR session UI, canteen UI, pagination UI, responsive/mobile layout | `frontend/src/pages/`, `frontend/src/components/`, `frontend/src/layouts/`, `frontend/src/context/`, `frontend/src/i18n/`, `frontend/src/services/` | `feature/attendance-marking`, `feature/reports`, `feature/classroom`, `feature/canteen`, `feature/i18n-design` | 35 tasks (+1 shared epic) in `docs/clickup-import.csv` | Slides 1–4 + live demo | Teacher login → QR session (2 periods) → student scan/present → canteen + language toggle |
| **Shaharia Abdullah Rakib** | C241047 | Backend / API / Database | Auth (JWT + bcrypt), period-weighted attendance logic, rotating QR token + hash, anti-proxy (location, one-device), rate limiting, injection protection, MongoDB models/schema, canteen payment APIs | `backend/controllers/`, `backend/models/`, `backend/routes/`, `backend/middleware/`, `backend/utils/`, `backend/scripts/` | `feature/authentication`, `feature/courses`, `feature/qr-session`, `feature/anti-proxy` | 35 tasks (+1 shared epic) in `docs/clickup-import.csv` | Slides 5–8 | Code walkthrough: login API, QR session + token hash, period calculation, security middleware |
| **Sumit Barua Kishore** | C241063R | Testing / Documentation / Presentation | Jest + Supertest tests (90 tests; 97.17% line coverage in the previous 89-test run), SRS, UML/ER/architecture diagrams, API docs, ClickUp plan, GitHub workflow doc, final presentation | `backend/tests/`, `backend/jest.config.js`, `docs/` (SRS, DESIGN, API, diagrams, presentation) | `feature/testing`, `feature/docs`, `feature/deployment` (verification) | 31 tasks (+1 shared epic) in `docs/clickup-import.csv` | Slides 9–13 | Run `npm test`, show coverage report, SRS + diagrams, submission checklist |

## How the work was divided

- **Tohin** built everything the user **sees and clicks** (frontend).
- **Rakib** built everything that **checks, calculates and saves** (backend + database).
- **Kishore** **proved it works and documented it** (tests, SRS, diagrams, presentation).

The three parts meet through the REST API: Tohin's pages call Rakib's
endpoints (listed in `docs/API.md`), and Kishore's tests call the same
endpoints to verify them.

## Individual files

- [TOHIN-C241073-Frontend.md](TOHIN-C241073-Frontend.md) — Frontend / UI + demo
- [RAKIB-C241047-Backend.md](RAKIB-C241047-Backend.md) — Backend / API / Database
- [KISHORE-C241063R-Testing-Docs.md](KISHORE-C241063R-Testing-Docs.md) — Testing / Documentation / Presentation

Each file has: responsibilities, modules owned, key files, what to show
sir, likely viva questions with short answers, GitHub branch + PR plan,
and ClickUp tasks summary.

## Separate code packages (one zip per member)

Sir asked to see **separate code per member**. Besides the full project
(`attendify.zip`), each member has his own code package:

| Package | Owner | Contents |
|---|---|---|
| `attendify-tohin-frontend.zip` | IFTEQAR UDDIN TOHIN (C241073) | `frontend/` source (no `node_modules`/`dist`) + his member doc + `README-OWNER.txt` |
| `attendify-rakib-backend.zip` | Shaharia Abdullah Rakib (C241047) | `backend/` app source (no `node_modules`/`.env`, tests excluded — they are Kishore's) + his member doc + `README-OWNER.txt` |
| `attendify-kishore-testing-docs.zip` | Sumit Barua Kishore (C241063R) | `backend/tests/` + Jest config + `docs/` (SRS, diagrams, API docs, coverage, presentation) + his member doc + `README-OWNER.txt` |

## Shared rules (all members)

- Nobody commits directly to `main`. Work happens on `feature/*` branches,
  merges into `develop` by Pull Request, and another member reviews the PR
  (see `docs/GITHUB_WORKFLOW.md`).
- ClickUp tasks are assigned by name in `docs/clickup-import.csv`
  (102 items: 1 epic, 15 features, tasks/subtasks; Tohin 35, Rakib 35,
  Kishore 31, 1 shared).
- Every member can explain the whole project in short, but each member
  answers deep questions about his own part.
