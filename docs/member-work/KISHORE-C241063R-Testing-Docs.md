# Sumit Barua Kishore — C241063R — Testing / Documentation / Presentation

Department of CSE, IIUC · Attendify (Smart Campus Platform)

## My responsibilities

- Prove the system works: Jest + Supertest automated tests and coverage.
- Write the SRS and design documents from the real implemented features.
- Draw all diagrams: UML, ER, architecture, component.
- API documentation, setup/deployment guides, submission checklist.
- ClickUp project plan (epic, features, tasks, sprints) and GitHub workflow doc.
- Build the final presentation and coordinate the speaking split.

## Modules / work I own (mapped to real files)

| Work | What it contains | Files |
|---|---|---|
| API tests | 90 tests in 7 suites: auth, courses, attendance, periods, classroom, campus/canteen, security/pagination | `backend/tests/*.jest.test.js` |
| Test setup | Jest config, test environment, global setup, helpers | `backend/jest.config.js`, `backend/tests/setupEnv.js`, `globalSetup.js`, `helpers/` |
| Smoke test | 104-check end-to-end API flow incl. weighted period cases | `backend/tests/smoke.test.js` |
| Coverage report | Lines **97.22%**, statements 94.49%, functions 97.45%, branches 80.90% (requirement: minimum 70%) | `docs/TEST_COVERAGE_REPORT.md` |
| SRS | 46 functional requirements, 15 non-functional, 10 user stories with acceptance criteria, team table | `docs/SRS.md` |
| Design document | 24 collections schema, normalization discussion, equivalent PostgreSQL schema + mapping, MongoDB justification | `docs/DESIGN.md` |
| Diagrams (PNG + Mermaid) | Use case, class, activity (attendance), sequence (QR attendance), ER, system architecture, component | `docs/diagrams/*.png`, `docs/diagrams/*.mmd` |
| API documentation | About 86 endpoints with auth/role and examples | `docs/API.md` |
| Project management | Epic → 15 features → 102 tasks, sprint plan, burndown, member assignment | `docs/PROJECT_MANAGEMENT.md`, `docs/clickup-import.csv` |
| GitHub workflow | main/develop/feature branches, PR template, review rotation, collaborator steps | `docs/GITHUB_WORKFLOW.md`, `.github/pull_request_template.md` |
| Setup / deployment docs | Local setup, Atlas + Render deployment steps, verification checklist | `docs/SETUP.md`, `docs/DEPLOYMENT.md`, `README.md` |
| Submission checklist | Every requirement from sir's PDF mapped to status/evidence | `docs/SUBMISSION_CHECKLIST.md` |
| Final presentation | 13 slides, speaker notes, 3-member speaking split, real coverage numbers | `docs/Attendify-Final-Presentation.pptx` |

## Key files to open if sir asks “show your work”

1. `backend/tests/periods.jest.test.js` — tests for 1/2/3-period attendance.
2. `docs/TEST_COVERAGE_REPORT.md` — 97.22% line coverage proof.
3. `docs/SRS.md` — requirements and user stories.
4. `docs/diagrams/er.png` + `sequence-qr-attendance.png` — database and QR flow.
5. `docs/SUBMISSION_CHECKLIST.md` — requirement-by-requirement evidence.

## What I will show sir (~4 minutes)

1. Run `cd backend && npm test` → **90/90 tests pass** on screen.
2. Coverage report → 97.22% lines, above the 70% minimum (80%+ preferred).
3. One period test explained: 2-period session, one scan, credited 2;
   week 2 + 1, percentage 66.7% / 33.3% cases.
4. SRS structure: FR/NFR/user stories; one user story read aloud.
5. Diagrams: use case (actors), ER (entities + relationships),
   sequence (student scan → server checks → present saved).
6. ClickUp plan + GitHub branch/PR workflow in one minute.
7. Honest remaining items: deployment URL after logins, ClickUp workspace
   creation, sir's decision on MongoDB vs PostgreSQL.

## Likely viva questions (short answers)

1. **What is Jest?** — A JavaScript testing framework; it runs test files
   and reports pass/fail.
2. **What is Supertest?** — It sends fake HTTP requests to our Express API
   in tests, without opening a browser.
3. **What is code coverage?** — The percentage of code lines executed by
   tests. Ours is 97.22% lines; sir asked for at least 70%.
4. **Unit test vs API/integration test?** — Unit tests check one small
   function; our API tests check a full flow, e.g. login → session → present.
5. **What is an SRS?** — Software Requirements Specification: what the
   system must do (functional), how well (non-functional), and user stories.
6. **Functional vs non-functional requirement?** — Functional = a feature
   (student can scan QR). Non-functional = quality (response fast, secure).
7. **What does the ER diagram show?** — Entities (User, Course, Session,
   Attendance…), their attributes and relationships with cardinality.
8. **What does the sequence diagram show?** — Time order of messages:
   student scans → API validates token/enrollment/device → attendance saved
   → response shown.
9. **How did you test the period rule?** — Separate tests for 1, 2 and
   3-period sessions and mixed weeks, checking credited periods and %.
10. **What is a sprint / burndown?** — A sprint is a short work cycle with
    selected tasks; burndown shows remaining work decreasing over time.
    Our plan and task list are in `docs/PROJECT_MANAGEMENT.md`.

## GitHub branch + PR plan (mine)

- My branches: `feature/testing`, `feature/docs`,
  `feature/deployment` (verification).
- I commit tests and docs, open a PR into `develop`, and Tohin or Rakib
  reviews it before merge.
- I review Rakib's backend PRs by checking tests still pass.

## ClickUp tasks summary (mine)

- 31 assigned tasks (+1 shared epic) in `docs/clickup-import.csv`.
- Areas: Jest/Supertest suite + coverage, smoke test, SRS, design doc,
  all 7 diagrams, API docs, ClickUp plan, GitHub workflow, setup/deployment
  guides, presentation, submission checklist.
- Sprints: Sprint 1 test setup + SRS start, Sprint 2 diagrams + API docs,
  Sprint 3 coverage report + presentation + deployment verification.

## Update (2026-12-14, live site)
- Test suite now **90/90 pass** (added canteen-role authorization + new-order notification only to the canteen manager, and stock decrement / auto Sold Out / unlimited tests); line coverage was 97.17% in the previous 89-test run.
- Live: https://attendify-0z1y.onrender.com · Code: https://github.com/iftekartohin/attendify
