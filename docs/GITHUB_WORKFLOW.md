# Git & GitHub Workflow — Attendify

**Team (CSE, IIUC):** IFTEQAR UDDIN TOHIN (C241073, Frontend/UI + demo) ·
Shaharia Abdullah Rakib (C241047, Backend/API/Database) ·
Sumit Barua Kishore (C241063R, Testing/Documentation/Presentation).

## 1. Branch strategy

```
main        ──●──────────────────────●──────────▶  stable, deployable releases only
               \                    /
develop     ────●────●────●────●───●────────────▶  integration branch
                 \    \    \    \
feature/...       ●    ●    ●    ●                one branch per feature
```

| Branch | Purpose | Rules |
|---|---|---|
| `main` | Production-ready code; what gets deployed/submitted | No direct commits; merge only from `develop` via Pull Request; tag releases (`v1.0.0`) |
| `develop` | Integration of finished features | No direct feature work; merge only from `feature/*` via Pull Request |
| `feature/<name>` | One feature/fix per branch, branched from `develop` | Short-lived; deleted after merge |
| `fix/<name>` | Bug fix (same flow as feature) | Branched from `develop` (or `main` for urgent production fix) |

Feature branches used for Attendify (matching ClickUp, see
`PROJECT_MANAGEMENT.md`): `feature/authentication`, `feature/courses`,
`feature/qr-session`, `feature/attendance-marking`, `feature/anti-proxy`,
`feature/reports`, `feature/classroom`, `feature/communication`,
`feature/student-life`, `feature/campus`, `feature/canteen`,
`feature/i18n-design`, `feature/testing`, `feature/docs`,
`feature/deployment`.

### 1.1 Team, collaborators, and branch ownership

Each member has their **own GitHub account**, their **own feature
branches**, and commits only under their own name — never share an
account, password, or personal access token with a teammate.

| Member | Suggested responsibility | Example branches they own |
|---|---|---|
| IFTEQAR UDDIN TOHIN | Frontend / UI + live demo | `feature/attendance-marking`, `feature/reports`, `feature/classroom`, `feature/canteen`, `feature/i18n-design` |
| Shaharia Abdullah Rakib | Backend / API / Database | `feature/authentication`, `feature/courses`, `feature/qr-session`, `feature/anti-proxy` |
| Sumit Barua Kishore | Testing / Documentation / Presentation | `feature/testing`, `feature/docs`, `feature/deployment` (verification) |

Branch ownership follows the ClickUp assignee of the task
(`docs/clickup-import.csv`): the assignee creates the branch, pushes
their commits, and opens the Pull Request. Do not commit directly to
another member's branch without agreeing first — suggest changes as PR
review comments instead. If two members must work on one feature, split
it into two branches (e.g. `feature/canteen-ui` and
`feature/canteen-api`) and merge both into `develop` by PR.

**Invite collaborators (repository owner, one time):**
1. Open the repository on GitHub → **Settings → Collaborators**
   (under "Access"; GitHub may ask you to confirm your password).
2. Click **Add people**, enter each teammate's GitHub username or email,
   and send the invitation (write access).
3. Each teammate accepts the invitation (email link or
   github.com/notifications), then clones the repo and sets their own
   identity so commits show the right author:
   ```bash
   git clone https://github.com/<owner-username>/attendify.git
   cd attendify
   git config user.name "<your name>"
   git config user.email "<your GitHub email>"
   ```
4. Verify all three members appear under **Settings → Collaborators**
   before the first sprint work starts.

## 2. Commit message convention (Conventional Commits)

```
<type>(<scope>): <short summary in present tense>

<optional body: what and why>
<optional footer: Refs: ClickUp task / issue>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`.
Examples:

```
feat(qr-session): rotate QR token every 15 seconds with 5s grace
feat(canteen): add bKash/Nagad manual QR payment with TrxID verification
fix(attendance): reject duplicate mark in same session
docs(srs): add functional requirements FR-01 to FR-46
test(api): add Jest + Supertest coverage for auth and courses
chore(deploy): add render.yaml blueprint
```

## 3. Exact commands

### 3.1 One-time setup (create the repository)
```bash
cd attendify
git init
git branch -M main

# .gitignore must exclude secrets and build output (create it first):
cat > .gitignore <<'EOF'
node_modules/
dist/
.env
*.log
EOF

git add .
git commit -m "chore: initial commit - Attendify smart campus platform"

# Create an empty repo named "attendify" on github.com first (no README),
# then connect and push:
git remote add origin https://github.com/<your-github-username>/attendify.git
git push -u origin main

# Create the develop branch:
git checkout -b develop
git push -u origin develop
```
> ⚠️ Never commit `.env` files, `MONGO_URI`, `JWT_SECRET`, or real
> bKash/Nagad numbers. Only `.env.example` (placeholders) goes to GitHub.

### 3.2 Start a feature
```bash
git checkout develop
git pull origin develop
git checkout -b feature/qr-session
# ... write code ...
git add .
git commit -m "feat(qr-session): rotating QR with 15s interval and grace period"
git push -u origin feature/qr-session
```

### 3.3 Open a Pull Request (feature → develop)
On GitHub: **Pull requests → New pull request** → base: `develop`,
compare: `feature/qr-session` → fill in the PR template
(`.github/pull_request_template.md` loads automatically) → **Create pull
request**. Or with the GitHub CLI:

```bash
gh pr create --base develop --head feature/qr-session \
  --title "feat(qr-session): rotating QR attendance session" \
  --body "Implements FR-09 to FR-11. Tested: smoke checks for rotation/grace pass."
```

### 3.4 Code review and merge
1. The author requests review from **another team member** (GitHub PR
   page → **Reviewers** → pick a teammate — never yourself). That
   reviewer reads the diff and leaves **code review comments** on the PR.
   Suggested rotation so everyone reviews: IFTEQAR UDDIN TOHIN's PRs are reviewed by
   Shaharia Abdullah Rakib or Sumit Barua Kishore, Shaharia Abdullah Rakib's by
   IFTEQAR UDDIN TOHIN or Sumit Barua Kishore, Sumit Barua Kishore's by
   IFTEQAR UDDIN TOHIN or Shaharia Abdullah Rakib.
2. Author pushes fixes to the same feature branch; PR updates automatically.
3. Only after **another member approves** and tests pass does the author
   click **Merge pull request** (squash or merge commit) → **Delete
   branch**. **No self-merge:** the PR author must not approve or merge
   their own PR without another member's approval.
```bash
git checkout develop
git pull origin develop
git branch -d feature/qr-session        # delete local copy
```

### 3.5 Release (develop → main)
```bash
git checkout main
git pull origin main
git merge develop            # or open a PR develop -> main on GitHub (preferred)
git tag -a v1.0.0 -m "Attendify v1.0.0 - final lab submission"
git push origin main --tags
```
Preferred: open a Pull Request `develop → main` titled
`release: v1.0.0` so the release also has a review record; a member
other than the one who opened it reviews and approves it before merge.

### 3.6 Everyday commands
```bash
git status                  # what changed
git diff                    # unstaged changes
git log --oneline --graph --all   # branch history picture
git checkout -- <file>      # discard changes to one file
git stash && git stash pop  # park unfinished work temporarily
```

## 4. Pull Request rules (lab requirement)
- Every feature has its **own branch** and is merged **only through a PR**.
- PR title follows the commit convention; description uses the template
  (what/why, requirement IDs, how tested, screenshots for UI changes).
- At least one **code review comment** round and one **approval from
  another team member** before merging — the author never approves or
  merges their own PR alone (no self-merge). Reviewers comment on key
  decisions, e.g. "token stored as SHA-256 hash only — see DESIGN.md".
- **Branch protection (suggested, set once by the repo owner):**
  GitHub → **Settings → Branches → Add branch protection rule** (or
  Rulesets, if that is what your repo shows) for both `main` and
  `develop`: require a pull request before merging, require at least
  **1 approval**, dismiss stale approvals when new commits are pushed,
  require conversation resolution before merging, and block force pushes
  and branch deletion. This makes the "reviewed by another member, no
  direct commits, no self-merge" rules automatic instead of relying on
  memory. (Availability of some options depends on your GitHub plan and
  whether the repository is public or private — enable what your repo
  offers.)
- CI/manual checks before merge: backend smoke test passes, frontend
  `npm run build` passes, no `.env`/secrets in the diff.
- Link the ClickUp task in the PR description; move the ClickUp task to
  **In Review** when the PR opens and **Done** when it merges.

## 5. Repository layout expected on GitHub
```
attendify/
├── frontend/            React + Vite + Tailwind
├── backend/             Express API (routes/controllers/models/middleware)
├── docs/                SRS, DESIGN, diagrams, setup/deployment/workflow docs
├── .github/
│   └── pull_request_template.md
├── render.yaml          Render deployment blueprint
├── package.json         root build/start scripts
└── README.md
```
