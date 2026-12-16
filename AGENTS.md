<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# WinterRelief: agent guide

**WinterRelief: Winter and Flood Aid Coordination System.** *See where help is needed most, and send it there first.*

This is a CSE370 (Database Systems) course project. The proposal PDFs (`CSE370_Project_Proposal_Template*.pdf`) are git-ignored or not part of the code, so this file is the source of truth for scope and rules inside the repo. The latest proposal is `CSE370_Project_Proposal_Template_Updated.pdf`; this file follows it. When the proposal and the code disagree, follow this file and then raise the conflict with the team. `ReliefLink (TEMPLATE)/` is a different team's relief app, kept only as a **UI/UX reference** (palette, navbar with avatar menu, admin users table with search and filters). It is not part of WinterRelief, and its data model must not be copied.

Companion docs:

- [`docs/DEVELOPMENT_PLAN.md`](docs/DEVELOPMENT_PLAN.md): the build order, step by step, tied to the demo dates, with current progress.
- [`docs/FEATURES.md`](docs/FEATURES.md): how each of the 11 features works (tables, queries, endpoints, pages, edge cases), plus the API and page lists.

## What the app does

A web app that coordinates aid for areas hit by **cold waves and floods** in Bangladesh. It keeps a public list of approved **locations**, each tagged **winter**, **flood** or **both**. For each location it shows the aid types needed (clothes, blankets, food, shelter, medicine), the estimated amount, what has been received, what remains, and how many volunteers have confirmed. Users pledge money, donate clothes and blankets, request new locations and ask to volunteer. Admins review every submission before it counts.

## Team and ownership

| Member | Name | Owns | Other duties |
|---|---|---|---|
| Member 1 | Muhtadi Hashim Abdullah | Login/logout, F1 Activity certificate, F2 User account management, F3 Dynamic information display, F4 Aid needs list | DB design lead, schema and sample data; business-rule testing and bug list |
| Member 2 | Tanzim Mahmud Nahian | F5 Location requests, F6 Money pledges, F7 Clothes/blanket donations, F8 Volunteer upgrade requests | Interface layout, documentation |
| Member 3 | Ayam Dhar | F9 Volunteer join requests, F10 Review queue, F11 Relief summary report (extension) | Lab report lead |

## Stack and repository layout

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router) + shadcn/ui (Base UI, `base-nova` style) + Tailwind v4, in a single app at the repo root (same layout as `ReliefLink (TEMPLATE)/`) |
| Backend | Python 3 + Flask (JSON API) |
| Database | MySQL/MariaDB, run locally through XAMPP |
| DB driver | `mysql-connector-python`, raw parameterised SQL with no ORM (this is a database course, so the SQL is the deliverable) |

```
WinterRelief/
├─ app/                    Next.js App Router (frontend), same shape as ReliefLink (TEMPLATE)/app
│  ├─ (site)/              pages with the site header + footer
│  │  ├─ page.tsx                landing: leaderboards (F3)
│  │  ├─ locations/              needs list (F4), detail, request form (F5)
│  │  ├─ pledge/ donate/         F6, F7
│  │  ├─ me/                     account, submissions, upgrade (F8), volunteering (F9), certificates (F1)
│  │  └─ admin/                  review (F10), users (F2), report (F11), locations/[id] editor
│  ├─ (auth)/              full-screen split layout: /sign-in, /sign-up
│  ├─ globals.css          Tailwind v4 theme tokens
│  └─ layout.tsx           root layout
├─ components/             app-specific components (site-header, user-menu, status-badge, relief-badge, need-progress, …)
│  └─ ui/                  shadcn primitives (button, card, dialog, table, …)
├─ lib/                    api.ts (browser fetch), server-api.ts (server fetch + current user),
│                          types.ts (API shapes), format.ts (৳ / dates), relief.ts (winter/flood labels, icons),
│                          utils.ts (cn)
├─ proxy.ts                optimistic auth redirects (Next 16 renamed middleware → proxy)
├─ next.config.ts  tsconfig.json  eslint.config.js  postcss.config.mjs  components.json  package.json
├─ backend/                Flask backend (counterpart of ReliefLink (TEMPLATE)/backend)
│  ├─ app/
│  │  ├─ __init__.py       create_app()
│  │  ├─ db.py             connection pool + transaction helper (strict sql_mode)
│  │  ├─ auth.py           session loading, @login_required, @roles_required
│  │  ├─ review.py         the ONE shared approve/reject implementation (5 kinds)
│  │  ├─ targets.py        checks that a pledge/donation names a need the location really lists
│  │  ├─ certificates.py   certificate issuing (F1)
│  │  ├─ errors.py         ApiError + DB error → JSON mapping (trigger SIGNAL → 409)
│  │  ├─ cli.py            init-db, create-admin
│  │  └─ routes/           one blueprint per feature area
│  ├─ db/                  schema.sql, views.sql, triggers.sql, seed.sql
│  ├─ tests/
│  ├─ requirements.txt
│  └─ .env.example
├─ docs/                   DEVELOPMENT_PLAN.md, FEATURES.md
└─ ReliefLink (TEMPLATE)/  UI/UX + folder-layout reference only
```

## Commands

```bash
# Frontend (from repo root)
npm install
npm run dev            # Next on http://localhost:3000
npm run lint
npm run typecheck
npm run build

# shadcn components go into components/ui (run from repo root)
npx shadcn@latest add card table dialog

# Backend (from backend/; needs Python 3.11+)
python -m venv .venv
.venv\Scripts\activate          # Windows; source .venv/bin/activate elsewhere
pip install -r requirements.txt
copy .env.example .env          # then set SECRET_KEY (and DB_* if not XAMPP defaults)
python -m flask --app app init-db --seed    # (re)create the winterrelief DB with demo data (add --yes to skip the prompt)
python -m flask --app app run --debug --port 5000
python -m flask --app app create-admin      # bootstrap the first admin on a DB without seed data
python -m pytest                            # uses a separate winterrelief_test DB, rebuilt per test

# Database by hand instead of init-db (XAMPP MySQL running, from repo root)
mysql -u root -e "CREATE DATABASE IF NOT EXISTS winterrelief"
mysql -u root winterrelief < backend/db/schema.sql
mysql -u root winterrelief < backend/db/views.sql
mysql -u root winterrelief < backend/db/seed.sql
# triggers.sql uses DELIMITER, so load it with the mysql client or via init-db (phpMyAdmin: set the delimiter box to //)
mysql -u root winterrelief < backend/db/triggers.sql
```

Load order matters: `schema.sql` → `views.sql` → `triggers.sql` → `seed.sql`. On Windows with XAMPP, `mysql` lives at `C:\xampp\mysql\bin\mysql.exe` unless it is on PATH. phpMyAdmin (http://localhost/phpmyadmin) works too. `schema.sql` drops and recreates every table, so loading it wipes the data.

**Seeded accounts** (all with password `password123`, all `@winterrelief.test`):

| Account | Role / state |
|---|---|
| `admin@` (Imran Hossain), `admin2@` (Nadia Karim) | admin |
| `farhana@`, `sabbir@` | general |
| `rafi@` | general, with a pending upgrade request |
| `tanvir@`, `mim@`, `sadia@` | volunteer (some with past confirmed days, so certificates appear) |
| `karim@` | deleted account (cannot sign in) |

The seed has 7 locations (winter, flood and both), and every status of location request, pledge, donation, upgrade request and volunteer request.

## How the frontend talks to the backend

- Flask serves everything under `/api/*` on port 5000. Override the address with the `API_URL` env var for Next (default `http://127.0.0.1:5000`).
- `next.config.ts` **rewrites** `/api/:path*` → `http://127.0.0.1:5000/api/:path*`. The browser only ever talks to `localhost:3000`, so the Flask session cookie is first-party and **no CORS setup is needed**.
- Client Components call `apiFetch("/api/...")` from `lib/api.ts` (sends credentials, throws `ApiError` with `fields`).
- Server Components and Server Actions call Flask directly at `process.env.API_URL` through `apiGet` in `lib/server-api.ts`, which forwards the incoming cookie (`(await cookies()).toString()`). In Next 16, `cookies()`, `headers()`, `params` and `searchParams` are **async**; always `await` them.
- `proxy.ts` (formerly `middleware.ts`) may redirect logged-out users away from `/me`, `/admin`, `/locations/request`, `/pledge`, `/donate`. That is only a UX convenience. **Real authorisation always happens in Flask.**
- Before using any Next API, check `node_modules/next/dist/docs/` (e.g. `01-app/01-getting-started/16-proxy.md`, `01-app/02-guides/upgrading/version-16.md`).

## Roles and permissions

Roles are stored in `users.role`: `general`, `volunteer`, `admin`. There is **no owner role**. Everyone registers as `general`; the other two roles are granted, never self-chosen. A separate `users.account_status` (`active` / `deleted`) marks deleted accounts.

| Action | General | Volunteer | Admin |
|---|:-:|:-:|:-:|
| Browse locations / needs list / landing page | ✅ (also logged out) | ✅ | ✅ |
| Pledge money, donate clothes/blankets, request a location | ✅ | ✅ | ✅ |
| See own submissions and their status | ✅ | ✅ | ✅ |
| Send a volunteer upgrade request | ✅ | – | ❌ |
| Send a volunteer join request, confirm/decline an approved one | ❌ | ✅ | ❌ |
| View/print own certificates | ✅ (a former volunteer keeps theirs) | ✅ | ✅ |
| Review queue: approve/reject (never own items) | ❌ | ❌ | ✅ |
| Update a location's relief type and estimates | ❌ | ❌ | ✅ |
| Create admin accounts, remove an admin or the volunteer role, delete accounts | ❌ | ❌ | ✅ |
| Relief summary report | ❌ | ❌ | ✅ |

Every Flask route declares its allowed roles with the shared decorators (`@login_required`, `@roles_required("admin")`). Never hand-roll role checks inside a route. Keep this table and the decorators in sync, and keep a test per row (`tests/test_permissions.py`).

## Business rules (enforce in the DB where possible, otherwise in Flask)

1. Only admins review location requests, pledges, donations, upgrade requests and volunteer requests. **Nobody reviews their own submission.** (CHECK `reviewed_by <> submitted_by`.)
2. Pending, rejected and withdrawn items **never** count toward any total, count or leaderboard.
3. A rejection requires a non-empty remark. A decided item **never goes back to pending** (status-transition triggers).
4. Only admins create admin accounts. Nobody self-registers as admin. Removing an admin, or removing the volunteer role, turns the account into `general`. **The last remaining admin can be neither removed nor deleted.**
5. Deleting an account is a soft delete: `account_status='deleted'`, the account cannot log in, its pending submissions are withdrawn, its approved records stay.
6. Admins cannot volunteer or send upgrade/volunteer requests. Only volunteers send volunteer join requests; only general users send upgrade requests.
7. A user has **at most one pending upgrade request**; they may apply again after a rejection (unique key on a generated `pending_user_id` column).
8. A volunteer join request goes `pending → approved | rejected` (admin), then `approved → confirmed | declined` (volunteer). Confirming is refused once the date has passed.
9. A volunteer has **at most one open request per location**. Open means pending, or approved/confirmed with a date that has not passed (BEFORE INSERT trigger). A finished confirmed day does not block a new request.
10. A location's volunteer count = number of **confirmed** volunteer requests for it. It is computed, never stored.
11. A certificate is issued only for a confirmed volunteer request whose date has passed (`volunteer_date < CURDATE()`), **at most one per request**, and stores its own copy of the date and hours.
12. A pledge is for the general fund (`aid_type_id IS NULL`, no location) or for Food/Shelter/Medicine. A pledge naming a location must name an aid type (CHECK `chk_p_fund`) and that location must actually list that need. It counts toward a location's need only if it names **both**.
13. Pledge amount > 0 and volunteer hours > 0 (and ≤ 24). Donations are Clothes or Blankets only, as a whole number of pieces > 0.
14. Pledges, donations and volunteer requests may only reference **approved, listed** locations.
15. A location request names a relief type (winter / flood / both) and at least one aid type with an estimate. A request for an area already listed (same division + district + area) cannot be approved.
16. Remaining need = estimate − approved contributions. When it is ≤ 0, show **"Met"**.

## Conventions that matter

- **Totals are derived, never stored.** Amount received, remaining need, volunteer counts and leaderboards come from `GROUP BY` queries/views (`v_contributions_approved`, `v_location_aid_progress`, `v_location_volunteers`, `v_general_fund`). Do not add counter columns.
- **One review cycle.** All five submission tables share the columns `status`, `submitted_by`, `submitted_on`, `reviewed_by`, `reviewed_on`, `remark`. The approve/reject logic lives once in `app/review.py`; each kind has an approve hook (location request creates the location, upgrade request sets the role, contributions re-check their target, volunteer request checks role/date). The proposal says "accepted" for upgrade/volunteer requests; in the DB that is `approved`. `withdrawn` is an extra status set by the system when an account is deleted or loses its role.
- **Race-safe review.** `decide()` locks the row (`FOR UPDATE`), then decides with a conditional update: `UPDATE … SET status=… WHERE id=%s AND status='pending' AND submitted_by<>%s`. If `rowcount == 0`, report "already reviewed / not allowed". Never read-then-write without that guard.
- **Multi-step writes run in one transaction** (location approval, admin removal and account deletion, certificate issuing, volunteer request creation).
- **The database is the last line of defence.** CHECK constraints, UNIQUE keys and the triggers in `backend/db/triggers.sql` reject bad data even if Flask has a bug. A trigger `SIGNAL` (errno 1644) is turned into a 409 by `app/errors.py`. Connections use a strict `sql_mode`, because XAMPP's default silently coerces bad ENUM values.
- **Always parameterise SQL** (`cursor.execute(sql, params)`). Never use string formatting with user input.
- Passwords hashed with `werkzeug.security.generate_password_hash`. Never return `password_hash` from the API.
- Money is `DECIMAL(12,2)` in taka. Quantities are `INT` pieces. Dates are `DATE`, timestamps `DATETIME`.
- API errors return JSON `{ "error": "message", "fields"?: { "<field>": "message" } }` with a proper status (400 validation, 401 not logged in, 403 wrong role/own item, 404, 409 conflict/already reviewed). The frontend shows each message under the matching form field. Success bodies are plain JSON objects/arrays, with money as numbers and dates as ISO strings.
- The user's role and `account_status='active'` are re-read from the DB on every request (not trusted from the session), so demotions and deletions take effect immediately.
- The frontend is TypeScript (`.tsx`). shadcn primitives go in `components/ui`; app-specific components go in `components`.
- Do not commit `.env*`, the proposal PDFs, or `backend/.venv`.

## Known deviations from the proposal (agreed defaults; change only with team agreement)

- The proposal lists the frontend as "HTML, CSS, JavaScript and Bootstrap"; the repo uses Next.js (TypeScript) + shadcn/ui + Tailwind. The backend, database and driver match the proposal.
- A pledge that names a location must also name an aid type (a general-fund pledge has no location). Enforced by a CHECK constraint.
- Pledges and donations that name a location must target a need that location lists; approval re-checks this and the reviewer is told to reject instead if it no longer holds.
- The system status `withdrawn` exists in addition to pending/approved/rejected, for submissions cancelled by an account deletion or role removal.
- Filtering the needs list by relief type: `winter` matches winter + both, `flood` matches flood + both. Sorting by remaining need uses the average unmet share (remaining ÷ estimate), because taka and pieces can't be added.
- Deleted users are hidden from leaderboards, but their approved money still counts in totals.
- An admin can't drop a location need that already has approved contributions (409); lower the estimate instead.
