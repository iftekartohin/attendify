# Local Setup Guide — Attendify

**Author:** IFTEQAR UDDIN TOHIN, CSE, IIUC
This guide fills the gaps around the setup section in the project
[`README.md`](../README.md) (features + full API table are there; deployment
is in [`DEPLOYMENT.md`](DEPLOYMENT.md)).

## 1. Prerequisites
| Tool | Version | Check |
|---|---|---|
| Node.js | ≥ 18 (20 recommended) | `node -v` |
| npm | comes with Node | `npm -v` |
| Git | any recent | `git --version` |
| MongoDB | Atlas free cluster **or** local MongoDB | see §2 |
| Browser | Chrome/Edge/Firefox | camera scan needs HTTPS or `localhost` |

## 2. Database — pick one
**Option A: MongoDB Atlas (recommended, same as production)**
1. Create a free M0 cluster at <https://www.mongodb.com/atlas>.
2. **Database Access**: add a database user (username + password).
3. **Network Access**: allow your IP (or `0.0.0.0/0` for development).
   Both the user *and* network access are required, or the backend will not
   connect.
4. Copy the Node.js connection string; keep the database name `attendify`:
   `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/attendify`

**Option B: Local MongoDB**
Install MongoDB Community Server, start it, and use
`MONGO_URI=mongodb://127.0.0.1:27017/attendify`.

## 3. Backend
```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Edit `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/attendify
JWT_SECRET=<a long random string you invent>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
GOOGLE_CLIENT_ID=          # optional: Google sign-in (see docs/DEPLOYMENT.md)
```
For the Google button locally, also set `VITE_GOOGLE_CLIENT_ID` (same value) in `frontend/.env` before `npm run dev`/build.
Start it:
```bash
npm run dev                 # nodemon, auto-restart
# or: npm start             # plain node
```
Check: open <http://localhost:5000/api/health> →
`{"status":"ok","app":"Attendify API"}`.

## 4. Create the teacher account
Teachers cannot self-register. Create one from the terminal:
```bash
cd backend
node scripts/createTeacher.js "Your Teacher Name" teacher@example.com "StrongPassword"
```
(Alternative for a quick demo: set `SEED_DEMO=true` in `backend/.env` and
restart — demo teacher `teacher@attendify.demo` / `Teacher123`, demo student
`student@attendify.demo` / `Student123`, a course and canteen menu are created
automatically. Do not use demo accounts for real data.)

## 5. Frontend
New terminal:
```bash
cd frontend
npm install
cp .env.example .env        # contains VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

## 6. Windows one-click (built app, one URL)
`start-windows.bat` in the project root installs dependencies, builds the
frontend, and starts the backend serving everything at
<http://localhost:5000>. You still need `backend/.env` with a valid
`MONGO_URI` first (§2–§3). Note: `localhost` on your laptop is not reachable
from your phone — for phone use, deploy (see `DEPLOYMENT.md`) or use the
manual code instead of the camera.

## 7. First run walkthrough
1. Log in as teacher → **My Courses** → create `CSE-2101`.
2. Log out → **Register** as a student → **Courses** → Enroll in CSE-2101.
   (Use one browser tab: log out/in in the same tab, or use a second browser
   profile/incognito for the teacher so both stay logged in.)
3. As teacher → **QR Session** → select the course, set expiry minutes →
   **Generate QR Code**. The QR rotates every 15 s (old code valid 5 s more),
   so scan/copy the latest code and use it immediately. Leave the location
   check **off** the first time.
4. As student → **Scan QR** → scan with the camera or paste the manual code →
   "Attendance marked as Present".
5. Student **Overview / My Attendance** shows the percentage; teacher
   **Reports** shows student-wise present/absent/percentage, the live list,
   defaulters, and CSV/PDF export. If a student is blocked by the one-device
   rule, the teacher clears it via **Reports → Reset device**.

## 8. Running tests
```bash
cd backend
npm install --no-save mongodb-memory-server
node tests/smoke.test.js    # 97 API checks against a real (in-memory) MongoDB
cd ../frontend && npm run build   # production build check
```
Jest + Supertest unit/API tests and the coverage report: see
`TEST_COVERAGE_REPORT.md`.

## 9. Troubleshooting
| Problem | Fix |
|---|---|
| Backend exits: "Failed to start server" / connection timeout | `MONGO_URI` wrong, database user missing, or your IP not allowed in Atlas Network Access (§2) |
| `EADDRINUSE: port 5000` | Another process uses 5000 — stop it or change `PORT` in `backend/.env` (and `VITE_API_URL` to match) |
| Frontend loads but every API call fails | Backend not running, or `frontend/.env` `VITE_API_URL` does not point to `http://localhost:5000/api`; restart `npm run dev` after editing `.env` |
| Login works, then immediately logged out | `JWT_SECRET` changed between restarts — keep it stable in `.env` |
| Camera does not open | Camera needs `localhost` or HTTPS and browser permission; use the manual code as fallback |
| "Different device" rejection when marking | One-device binding — teacher resets it in **Reports → Reset device** |
| QR code rejected as expired/invalid | The QR rotated — use the newest code within its 15 s window (5 s grace) |
| Blank page from a built file opened via `file://` | Serve it through the backend (`npm start`, §6) instead of opening the file directly |
