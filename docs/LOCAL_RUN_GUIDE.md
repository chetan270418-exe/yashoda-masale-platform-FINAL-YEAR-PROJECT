# Running the whole stack locally

**Checked on:** 2026-12-02, Windows 11, Python 3.11, Node 20+, PostgreSQL 18.

This is the exact sequence that brings up a fully populated local environment.

---

## 1. Prerequisites

| Tool | Version used | Notes |
|---|---|---|
| PostgreSQL | 18 locally (`postgresql-x64-18`); CI uses `postgres:16-alpine` | Must be running on `localhost:5432` |
| Python | 3.11 | `python` on PATH |
| Node.js | 20+ | `npm` on PATH |
| Backend packages | `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `psycopg`, `bcrypt`, `pytest`, `ruff` | already installed in this environment |

`backend/.env` already points at the local database:

```
DATABASE_URL="postgresql+psycopg://postgres:...@localhost:5432/yashoda_masale"
TEST_DATABASE_URL="postgresql+psycopg://postgres:...@localhost:5432/yashoda_masale_test"
CORS_ORIGINS=["http://localhost:3000","http://127.0.0.1:3000"]
```

Both databases (`yashoda_masale` and `yashoda_masale_test`) already exist.

---

## 2. One-time setup

```powershell
cd backend
$env:PYTHONPATH = (Get-Location).Path     # the scripts import the "app" package
python -m alembic upgrade head             # schema -> 0009_order_hardening_invoices
python scripts/seed_roles.py               # the six canonical roles
python scripts/seed_catalog.py             # catalogue, price lists, variants
python scripts/seed_inventory.py           # warehouses
python scripts/seed_demo_users.py          # one demo account per role
python scripts/import_synthetic_data.py --package "..\docs\synthetic-data"
```

The last command writes the synthetic dataset package into the real schema. It is
idempotent: every primary key is a deterministic UUID derived from the package's own
identifier, so running it twice does not duplicate a row.

| Script | What it creates |
|---|---|
| `seed_roles.py` | owner, factory, warehouse, distributor, dealer, consumer |
| `seed_catalog.py` | 3 categories, 3 products, 9 variants, 3 price lists (MRP / DEALER / DISTRIBUTOR) |
| `seed_inventory.py` | WH-CENTRAL-01, WH-MUM-01 |
| `seed_demo_users.py` | one active account per role, password `Yashoda@2026` |
| `import_synthetic_data.py` | 100 products, 500 variants, 12 suppliers, 8 raw materials, 12 material lots, 200 batches with events, quality checks and decisions, 151 balances and movements, 150 dealer accounts, 10 000 orders, 25 101 order lines, 7 920 shipments, 7 920 invoices |

---

## 3. Run both servers

Quick launch on Windows (double-click `run-app.bat` in the repo root, or run from terminal):

```cmd
run-app.bat              # prepares the database, then launches Backend (8000) and Frontend (3000)
run-app.bat status       # ports plus a real health probe of both services
run-app.bat stop         # kills the whole launch stack (see the note below)
run-app.bat restart      # stop, then start again
run-app.bat setup        # runs migrations + core seeds + frontend npm install
run-app.bat setup-full   # setup + the synthetic dataset import
```

`run-app.bat` with no arguments is safe on a fresh clone: it checks PostgreSQL, applies any
pending migrations and seeds the database when the roles table is empty, then opens the two
service windows.

> `stop` kills the whole process stack, not only the process holding the port. The Next.js dev
> server supervises its worker and respawns it within a second, so killing just the port owner
> leaves the frontend running.

Or run manually in two separate terminals:

**Backend**

```powershell
cd backend
$env:PYTHONPATH = (Get-Location).Path
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend**

```powershell
cd frontend
npm install
npm run dev
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://127.0.0.1:8000/api/v1 |
| API docs | http://127.0.0.1:8000/docs |
| Health | http://127.0.0.1:8000/api/v1/health/ready |

The frontend reads `NEXT_PUBLIC_API_BASE_URL` and falls back to
`http://127.0.0.1:8000/api/v1`, which is the backend above. Both `http://localhost:3000`
and `http://127.0.0.1:3000` are accepted by the backend CORS parser (which supports both
JSON array and comma-separated string values).

---

## 4. Demo accounts

Every account uses the password **`Yashoda@2026`**.

| Email | Role | Lands on |
|---|---|---|
| `owner@yashoda-demo.com` | owner | full dashboard, analytics, forecasts, audit log |
| `factory@yashoda-demo.com` | factory | materials, production, quality |
| `warehouse@yashoda-demo.com` | warehouse | balances, movements, expiry and low-stock alerts |
| `distributor@yashoda-demo.com` | distributor | allocation, price lists |
| `dealer@yashoda-demo.com` | dealer | orders, invoices, shipments |
| `consumer@yashoda-demo.com` | consumer | catalogue, cart, own orders |

The 150 imported dealer accounts (`dealer0001@yashoda-demo.com` … `dealer0150@yashoda-demo.com`)
share the same password.

These accounts only exist because the data is synthetic. They are not sponsor accounts.

---

## 5. Things worth trying

| Route | What to check |
|---|---|
| `/` | the cinematic sequence, the product preview, the horizontal gallery |
| `/shop` | 103 products, search, category filter, role-resolved prices |
| `/products/{id}` | a product with its variants and the role price |
| `/cart` | add to bag, quantity stepper, decimal totals |
| `/trace` | paste `demo-00001-b0cbc61f` to open a public batch record |
| `/trace/demo-00001-b0cbc61f` | the public trace timeline |
| `/portal` | role workspaces; sign in as the owner first |
| `/portal/inventory` | balances, expiry alerts, low-stock alerts |
| `/portal/orders` | 10 000 orders across 730 days, with invoices and shipments |
| `/portal/production` | 200 batches, quality decisions, production plans |

A quick API check with no browser:

```powershell
curl.exe -X POST http://127.0.0.1:8000/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"email\":\"owner@yashoda-demo.com\",\"password\":\"Yashoda@2026\"}'
```

---

## 6. Checks

```powershell
cd backend
python -m pytest -q
python -m ruff check .

cd ..\frontend
npm run typecheck
npm test
npm run build
```

---

## 7. If something looks empty

| Symptom | Cause | Fix |
|---|---|---|
| The catalogue is empty | `seed_catalog.py` was not run | run it, then restart the frontend |
| The portal shows empty panels | the synthetic import was not run | run `import_synthetic_data.py` |
| `ModuleNotFoundError: No module named 'app'` | the backend root is not on the path | set `PYTHONPATH` to the `backend` folder |
| The frontend shows an API error | the backend is not running or is on another port | check `http://127.0.0.1:8000/api/v1/health/ready` |
| Prices show as missing | a variant has no price list item | re-run `seed_catalog.py` and the importer |
| Login is rejected | the demo users were not seeded | run `seed_demo_users.py` |

**Resetting the demo data:** the importer only inserts, it never deletes. To start over,
drop and recreate the `yashoda_masale` database, then run the setup in section 2 again.
Never do that on a database that holds real records.
