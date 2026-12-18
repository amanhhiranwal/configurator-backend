# Makerspace Configurator

Stack: PostgreSQL · Node/Express (`backend/`) · React + Vite (`frontend/`).
This first cut contains the **masters** read from the Figma prototype (Configurator-Makerspace).

## Masters

| Master                     | Table                          | Source in the Figma flow                                                                   |
| -------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| Grades                     | `grades`                       | Students step, module grade matrix (Grade 1–12)                                            |
| Modules                    | `modules` + `module_grades`    | Modules step: 10 modules, each curated for a grade range; recommended kit ratio; kit price |
| Kit Ratios                 | `kit_ratios`                   | Ratio step: "1 kit per N students"                                                         |
| Training Modes             | `training_modes`               | Faculty step: On-site ₹90,000 / session, Off-site ₹14,000 / teacher                        |
| Lab Configuration          | `lab_config_items`             | Outer Wall, Theme Door, Internal Theme                                                     |
| Roles / Boards / Timelines | `roles`, `boards`, `timelines` | Customer details dropdowns                                                                 |
| Settings                   | `settings`                     | GST 18%, free faculty sessions (2), default rooms / students per room / workstations       |

Seed values that were **not visible in the prototype** (assumed, edit in the UI): the option lists for Roles,
Boards and Timelines (only "Principal", "CBSE", "3–6 months" appear), kit unit prices, the descriptions of
Theme Door / Internal Theme, and the grade range of **Resin Art** (empty).

## Configurator flow (`/configurator`)

Seven steps, mirroring the prototype. State is kept in the browser (draft survives a reload) and priced live by the server.

| #   | Step              | What happens                                                                                                       |
| --- | ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| 01  | Customer details  | Name, email, phone, role, institution, board, location, timeline, comments                                         |
| 02  | Students          | Add grades, enter students per grade (or section-wise)                                                             |
| 03  | Modules           | A: module × grade matrix · B: kit ratio per module (+ per-grade kit override) · C: rooms and module-to-room layout |
| 04  | Faculty           | On-site / off-site training; then "Add infrastructure theme?"                                                      |
| 05  | Lab configuration | Outer Wall / Theme Door / Internal Theme per room (skipped if you answer No)                                       |
| 06  | Review            | Summary with Edit links                                                                                            |
| 07  | Pricing           | Itemised quote → **Save quote** (stored in `configurations`, listed under _Saved quotes_)                          |

### Pricing rules (`backend/src/pricing/calculate.js`)

- Kits per lab for a module = Σ over its ticked grades of `ceil(students ÷ students_per_kit)` (overridable per grade).
- Every room containing the module gets a full kit set: `kits × kit_unit_price` ("Puppetry Lab 1 Kits", "Puppetry Lab 2 Kits"…).
- On-site training: flat fee per module (covers `free_faculty_sessions`); each extra session adds the fee again per module. _(assumption)_
- Off-site training: price × number of teachers.
- Lab configuration items: price per room (empty price = "On request", counted as ₹0).
- GST (`gst_percent` setting) on the subtotal. A module with no kit price counts as ₹0 and is flagged "Price not set".
- Max modules per room is the `max_modules_per_room` setting (3 modules ⇒ at least 2 rooms, as in the prototype).

Placeholder kit prices are seeded only for Puppetry (₹18,000), Wood Working (₹6,000) and AR / VR (₹9,000); set the rest in
**Masters → Modules**.

## Run it

```bash
# 1. backend
cd backend
cp .env.example .env        # set DATABASE_URL and JWT_SECRET (openssl rand -hex 32)
createdb configurator       # or: psql -c "CREATE DATABASE configurator"
npm install
npm run db:setup            # migrate (+ sync user types from config) + seed (masters, admin & demo user)
npm run dev                 # http://localhost:4000

# 2. frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173  (proxies /api -> :4000)
```

## App layout

Left-menu shell (as in the Figma): **Dashboard**, **My Configurations** (all of them for admins), and for admins **Modules**,
**Kits & Components**, **Settings** and **Users**. The nine masters sit under those three menu entries as tabs
(Kits & Components: kit ratios, lab config items, training modes; Settings: settings, grades, roles, boards, timelines).

## Backend structure (MVC)

```
backend/src
  config/auth.config.js     user types {admin:1, users:2}, permissions, role→permission map, auth settings
  models/                   SQL only (users, user types, masters, configurations, catalog)
  views/                    response presenters (what leaves the API: e.g. users never expose password_hash)
  controllers/              request handling + validation, calls models, returns views
  routes/                   URL → middleware (authenticate / authorize) → controller
  middleware/               auth (authenticate, authorize, authorizeAny), login throttle, errors
  services/                 password hashing (scrypt), JWT, pricing engine, user input rules
  masters/registry.js       table/field definitions for every master
  db/                       pool, migrations, migrate + seed scripts
```

## Authentication & RBAC

- **User types live in `backend/src/config/auth.config.js`**: `USER_TYPES = { admin: 1, users: 2 }`. They are upserted into the
  `user_types` table by `npm run db:migrate` and on every server start, so the DB always matches the file.
- **Permissions** are defined in the same file (`PERMISSIONS`, `ROLE_PERMISSIONS`). The server refuses to start if a user type
  has no permission entry. To add a type: add it to `USER_TYPES` and `ROLE_PERMISSIONS`, restart.
- Login returns a JWT (`Authorization: Bearer …`). The user is re-read from the DB on each request, so deactivating a user
  or changing their type takes effect immediately.
- Passwords are hashed with scrypt. Failed logins are throttled (10 per IP+email per 15 min). Self-registration is off
  (`ALLOW_SELF_REGISTRATION=true` enables it; new accounts are always the default non-admin type).
- Seeded accounts come from `SEED_*` values in `.env` (see `.env.example`; change them for anything non-local).

| Permission                                       | admin | users |
| ------------------------------------------------ | :---: | :---: |
| `configurator:use` (wizard data + live estimate) |   ✓   |   ✓   |
| `configurations:create`                          |   ✓   |   ✓   |
| `configurations:read_own`                        |   ✓   |   ✓   |
| `configurations:read_all`                        |   ✓   |       |
| `masters:read` / `masters:write`                 |   ✓   |       |
| `users:manage`                                   |   ✓   |       |

Admins manage accounts in the **Users** screen (`/users`): add, edit (name, email, type, reset password), disable/enable, delete.

Safeguards: you can't demote, deactivate or delete yourself, nor the last active admin; a user asking for someone else's quote gets 404.

## API

All routes except `/api/health` and `/api/auth/*` need a token.

```
POST   /api/auth/login                      { email, password } -> { token, user, permissions }
GET    /api/auth/me
POST   /api/auth/change-password            { current_password, new_password }
POST   /api/auth/register                   403 unless ALLOW_SELF_REGISTRATION=true

GET    /api/users, /api/users/types         users:manage
POST   /api/users                           { name, email, password, user_type: "admin"|"users" }
GET|PUT|DELETE /api/users/:id

GET    /api/configurator/bootstrap          configurator:use — all active master data for the wizard
POST   /api/configurator/estimate           configurator:use — { state } -> priced quote (live panel)
POST   /api/configurator/configurations     configurations:create — validate, price, save (owner = caller)
GET    /api/configurator/configurations[/:id]   own quotes, or all with configurations:read_all

GET    /api/masters                         masters:read — metadata for every master
GET    /api/masters/:master[/:id]           masters:read (?active=true hides inactive rows)
POST|PUT|DELETE /api/masters/:master[/:id]  masters:write (409 if the row is referenced elsewhere)
```

`modules` also reads/writes `grade_ids` (the grades a module is offered for).

## Adding a master

1. Add a table in a new `backend/src/db/migrations/00N_*.sql`.
2. Add an entry in `backend/src/masters/registry.js`.
3. Run `npm run db:migrate` — the frontend picks it up automatically (sidebar, list, form). Writes need `masters:write`.
