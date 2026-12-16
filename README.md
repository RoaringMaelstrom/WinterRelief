# WinterRelief

**Winter and Flood Aid Coordination System.** *See where help is needed most, and send it there first.*

A CSE370 (Database Systems) project: a web app that coordinates aid for areas hit by cold waves and floods in Bangladesh. People pledge money, donate clothes and blankets, request new areas and volunteer; admins review every submission before it counts.

- **Frontend:** Next.js 16 + shadcn/ui + Tailwind (`app/`, `components/`, `lib/` at the repo root)
- **Backend:** Flask JSON API with raw SQL (`backend/`)
- **Database:** MySQL/MariaDB through XAMPP (`backend/db/`)

Start here:

| Doc | What it covers |
|---|---|
| [`AGENTS.md`](AGENTS.md) | scope, roles, business rules, conventions, commands, seeded accounts |
| [`docs/DEVELOPMENT_PLAN.md`](docs/DEVELOPMENT_PLAN.md) | build order, demo dates, progress |
| [`docs/FEATURES.md`](docs/FEATURES.md) | how each of the 11 features works, API and page lists, demo script |

Quick start (XAMPP MySQL running):

```bash
npm install
cd backend && python -m venv .venv && .venv\Scripts\activate && pip install -r requirements.txt
copy .env.example .env                     # set SECRET_KEY
python -m flask --app app init-db --seed   # creates the database with demo data
python -m flask --app app run --debug --port 5000
# in another terminal, from the repo root
npm run dev                                # http://localhost:3000
```

Sign in with `admin@winterrelief.test` / `password123` (see `AGENTS.md` for the other seeded accounts).
