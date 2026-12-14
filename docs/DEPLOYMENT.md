# Deployment Guide — Attendify (MongoDB Atlas + Render)

**Author:** IFTEQAR UDDIN TOHIN, CSE, IIUC
Result: one public HTTPS URL (works on mobile, camera QR scan included).
The backend serves the built frontend, so there is a single service to deploy.
You need your own free accounts: **GitHub**, **MongoDB Atlas**, **Render**.
Never share account passwords in chat or commit them to Git.

## 1. Push the code to GitHub
Follow `docs/GITHUB_WORKFLOW.md` §3.1–3.2 (init, `.gitignore` with `.env`,
push `main` + `develop`). Render deploys from the GitHub repository, so this
step is required first. Confirm on GitHub that no `.env` file is visible.

## 2. Create the MongoDB Atlas database
1. Go to <https://www.mongodb.com/atlas> → sign up / log in → **Create** a
   free **M0** cluster (any cloud/region close to Bangladesh, e.g. AWS
   ap-south-1 Mumbai or ap-southeast-1 Singapore).
2. **Database Access** → **Add New Database User**: username + a strong
   password (save it in your password manager). Role: *Read and write to any
   database*.
3. **Network Access** → **Add IP Address** → **Allow Access from Anywhere**
   (`0.0.0.0/0`). This is needed because Render's free service has no fixed
   IP. (Both step 2 and step 3 are required — missing either one is the most
   common reason the backend cannot connect.)
4. **Database → Connect → Drivers (Node.js)** → copy the connection string,
   e.g. `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/attendify?retryWrites=true&w=majority`.
   Replace `<username>`/`<password>` with the database user from step 2
   (URL-encode special characters in the password). Keep the database name
   `attendify` in the path.

## 3. Deploy on Render (blueprint)
The repository already contains `render.yaml`:

```yaml
services:
  - type: web
    name: attendify
    runtime: node
    plan: free
    buildCommand: npm run build
    startCommand: npm start
    healthCheckPath: /api/health
    envVars:
      - key: NODE_VERSION
        value: "20"
      - key: MONGO_URI
        sync: false          # you paste the Atlas string in the dashboard
      - key: JWT_SECRET
        generateValue: true  # Render generates a strong secret for you
      - key: JWT_EXPIRES_IN
        value: 7d
      - key: SEED_DEMO
        value: "true"        # create demo accounts/course/menu on first start
```

Root `package.json` scripts behind it:
- `npm run build` → installs backend + frontend, builds the frontend with
  `VITE_API_URL=/api` (same origin).
- `npm start` → starts the Express backend, which also serves
  `frontend/dist`.

Steps:
1. Go to <https://render.com> → sign up with GitHub → **New → Blueprint**.
2. Select the `attendify` repository → Render reads `render.yaml`.
3. When asked for **`MONGO_URI`**, paste the Atlas connection string from §2.
   (`JWT_SECRET` is generated automatically.)
4. **Apply / Create** → wait for the build (first build takes a few minutes).
5. Open the service URL, e.g. `https://attendify-xxxx.onrender.com`.
   That URL is the **deployment URL** for the final submission.

> Free-plan note: the service sleeps after inactivity, so the first open can
> take ~30–60 seconds to wake. Open it once before a demo/presentation.

## 4. Environment variables
| Variable | Where | Value |
|---|---|---|
| `MONGO_URI` | Render (secret) | Atlas connection string (§2) |
| `JWT_SECRET` | Render (generated) | Long random secret; changing it logs everyone out |
| `JWT_EXPIRES_IN` | Render | `7d` |
| `SEED_DEMO` | Render | `true` for first deploy; can stay `true` (seed only creates missing records) or set `false` later |
| `NODE_VERSION` | Render | `20` |
| `PORT` | Render provides it | Do not set manually on Render |
| `CLIENT_URL` | Optional | Only if the frontend is hosted on a different domain (CORS pin). Not needed for the one-service deploy |
| `VITE_API_URL` | Build time | Set to `/api` by the root build script; only change for split hosting |
| `GOOGLE_CLIENT_ID` | Render (secret-ish) | Google OAuth **Web** client ID for "Continue with Google" (backend token check) |
| `VITE_GOOGLE_CLIENT_ID` | Render (build time) | Same client ID; frontend shows the Google button only when this was set during build |

### Google sign-in setup (optional)
1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → type **Web application**.
2. Authorized JavaScript origins: `https://attendify-0z1y.onrender.com`, `http://localhost:5000`, `http://localhost:5173`.
3. Set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` (same value) in Render, then redeploy (the frontend value is baked in at build time).
4. New Gmail users become **students**; an existing teacher/canteen/student account with that Gmail keeps its role.

## 5. Demo seed (first startup)
With `SEED_DEMO=true`, `backend/scripts/seedDemo.js` runs once the database
connects and creates only what is missing:
- Demo teacher: `teacher@attendify.demo` / `Teacher123`
- Demo student: `student@attendify.demo` / `Student123`
- A demo course with the student enrolled, canteen menu items, and canteen
  payment settings with **placeholder** numbers (`01700000000` /
  `01800000000` — replace them in Canteen → Payment Settings before any real
  payment; also change/remove demo accounts before real use).

## 6. Verify checklist (after deploy)
- [ ] `https://<your-app>.onrender.com/api/health` returns `{"status":"ok",...}`
- [ ] Login page opens; Bangla/English toggle works
- [ ] Demo teacher login works; dashboard and course are visible
- [ ] Teacher starts a QR session; QR rotates every 15 s
- [ ] On a phone: demo student logs in, scans the QR (camera permission +
      HTTPS), sees "Attendance marked as Present"
- [ ] Scanning again is rejected (duplicate); an old screenshot QR is rejected
- [ ] Teacher Reports shows the student present; CSV and PDF download
- [ ] Student orders a canteen item (Cash on Delivery), teacher sees the
      order, marks cash received, completes it; sales summary updates
- [ ] Register a new student account and enroll in the course
- [ ] Refreshing any page (e.g. `/dashboard`) does not 404 (SPA fallback)

## 7. Updating the deployed app
Push to the branch Render watches (default `main`):
```bash
git checkout main && git merge develop && git push origin main
```
Render rebuilds and redeploys automatically. Watch **Render → attendify →
Logs** if anything fails; the most common failure is a wrong `MONGO_URI`
(check database user + Network Access again, §2 steps 2–3).

## 8. Alternative: split hosting (optional)
Frontend on Vercel/Netlify (`npm run build`, output `dist`,
`VITE_API_URL=https://<backend-domain>/api`) and backend on Render/Railway
with `CLIENT_URL=https://<frontend-domain>`. The one-service setup above is
simpler and is the recommended route for this project.
