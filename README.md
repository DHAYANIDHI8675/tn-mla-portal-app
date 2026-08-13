# TN MLA Portal

A public directory of all 234 Tamil Nadu Legislative Assembly constituencies —
who currently represents each seat, which district it is in, and which contact
details the official Assembly directory publishes. Split into a real **frontend** (React) and **backend** (FastAPI +
MySQL), replacing the earlier single-file static build.

```
tn-mla-portal-app/
├── backend/            FastAPI + SQLAlchemy + MySQL API
│   ├── app/
│   │   ├── main.py         FastAPI app + CORS
│   │   ├── config.py        Settings (reads .env)
│   │   ├── models.py        District, Constituency, Ward
│   │   ├── schemas.py        Pydantic response shapes
│   │   ├── serializers.py
│   │   ├── db/session.py    DB engine/session
│   │   └── routers/          districts, constituencies, collectors, wards, dashboard,
│   │                         investments, careers and protected administration
│   ├── seed/
│   │   ├── seed_data.py      Loads the JSON below into MySQL
│   │   ├── districts.json    38 districts
│   │   ├── seats.json        All 234 constituencies + current MLA/party
│   │   ├── mla_verification_report.json  Official-source audit summary
│   │   ├── extra.json        Sourced bio/contact details, keyed by seat number
│   │   └── collectors.json   All 38 district collectors + official contacts/sources
│   │   ├── investment_projects.json     Source-linked private investments/expansions
│   │   └── career_specializations.json  IT, non-IT and sector career taxonomy
│   ├── requirements.txt
│   └── .env.example
└── frontend/            React + Vite
    ├── src/
    │   ├── main.jsx / App.jsx       Router setup
    │   ├── pages/                    Home, Dashboard, MLAs, Directory, Collectors, Notes
    │   ├── components/               Navbar, Footer, MlaCard, IndiaTnMap, SearchPanel, BarChart
    │   ├── hooks/                    useNotes (localStorage-only)
    │   ├── i18n/                     English/Tamil language context + translations
    │   ├── api/client.js             fetch wrapper for the backend
    │   └── index.css                 Global ink, temple-gold and kumkum design system
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── .env.example
```

## Visual system

- The public portal uses an ink-charcoal base, antique temple-gold accents,
  and muted kumkum-maroon supporting states. Party colors are reserved for
  the actual party tags on representative records.
- Dashboard, All MLAs, MLA detail, and Directory reuse the same circular-photo
  representative card, including constituency, district, party, and AC data.
- The home page features an accurate, boundary-accessible map of all 38
  Tamil Nadu districts. Hover or keyboard focus previews a district's
  representative, party, and district collector.
- Directory (Find MLA/Ward) uses a straightforward district and constituency
  picker to look up a representative.
- Card grids reveal with a short stagger, page routes cross-fade, and all
  decorative motion is disabled when the operating system requests reduced
  motion.

## 1. Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Linux / macOS
# Windows PowerShell: .\venv\Scripts\Activate.ps1
pip install -r requirements.txt

cp .env.example .env
# edit .env with your real MySQL host/user/password
```

Create the database (MySQL must already be running):

```sql
CREATE DATABASE tn_mla_portal CHARACTER SET utf8mb4;
```

Seed it — this recreates the project tables and loads all 234 constituencies:

```bash
python -m seed.seed_data
```

The seed command replaces the existing `districts`, `constituencies`, and
`wards` tables for this project. Export any custom ward rows before re-seeding.
When upgrading an older installation, run the seed command again so MySQL also
stores the current official MLA contact fields. The API additionally falls
back to the verified `seats.json` directory when an existing row has an empty
phone, email, address, profile, or portrait field.

Run the API:

```bash
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/docs` for interactive Swagger docs. Key endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /api/districts` | List all 38 districts |
| `GET /api/districts/{name}/constituencies` | Constituencies in one district |
| `GET /api/mlas` | All 234 seats — filter with `?district=`, `?party=`, `?q=` |
| `GET /api/mlas/{id}` | Full detail for one seat (AC number 1–234) |
| `GET /api/collectors` | All 38 district collectors; search with `?q=` |
| `GET /api/collectors/{district}` | One district's collector and official contact details |
| `GET /api/wards/search` | Ward → councillor lookup (`?ward_number=&local_body=&district=`) |
| `GET /api/dashboard` | Seat counts by party / reservation / district |
| `GET /api/investments` | Private projects; filter by `district`, `sector`, `status`, `specialization`, `career_type`, or `q` |
| `GET /api/investments/meta` | All district, sector, status and specialization filter values |
| `GET /api/investments/summary` | Published investment/job totals and district/sector counts |
| `GET /api/investments/{id}` | One project, source record and mapped career pathways |
| `GET /api/careers/specializations` | Full IT, engineering, operations, business and sector-specialist catalogue |
| `POST /api/admin/login` | Administrator sign-in; returns a time-limited signed token |
| `GET /api/admin/recovery-hint` | Safe owner-configured recovery hint |
| `POST /api/admin/recover` | Reset the password with the private recovery code and sign in |
| `GET /api/admin/overview` | Protected publishing and directory health summary |
| `POST /api/admin/mlas` | Create and publish a new constituency record |
| `GET/PUT/DELETE /api/admin/mlas/{id}` | View, edit or safely remove a public record |
| `POST /api/admin/mlas/{id}/restore` | Restore a removed public record |
| `GET /api/admin/removed` | Protected list of reversible removals |
| `PUT /api/admin/settings/profile` | Change the owner name and login email |
| `PUT /api/admin/settings/password` | Change the password and invalidate older sessions |
| `GET /api/admin/sources` | Protected registry of packaged JSON source files |
| `GET /api/admin/updates` | Protected audit history of published changes |

## 2. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env    # optional — dev proxy already points at localhost:8000
npm run dev
```

Visit `http://localhost:5173`. During development, Vite proxies `/api/*`
requests to the backend on port 8000, so no CORS setup is needed locally.

For production, set `VITE_API_BASE_URL` in `frontend/.env` to your deployed
API's URL, and `CORS_ORIGINS` in `backend/.env` to your deployed frontend's
URL, then `npm run build` in `frontend/`.

Both `npm run dev` and `npm run build` automatically generate a browser-side
verified contact directory from `backend/seed/seats.json`. This ensures the
All MLAs page, district/constituency picker, and direct Find My MLA search all
show the same official phone, email, address, profile, and portrait fields even
when an older API response omits them.

The same sync step packages `investment-data.json` from the backend investment
and career seed files. Investments and Careers use the FastAPI endpoints when
they contain data, then automatically use this packaged source-linked dataset
when the backend is stopped, older than these endpoints, or has not been seeded.
This means both pages remain populated during a frontend-only launch; starting
and seeding FastAPI is still recommended for the complete client/server setup.
The public MLA directory and dashboard also use their packaged verified rows
when the API is unavailable, so a frontend-only preview remains complete.

## 3. Administrator login

Normal visitors do **not** need an account. Every existing public page remains
open and read-only. The **Admin** link in the header opens the premium login at
`http://localhost:5173/admin/login`.

For the first local run, copy `backend/.env.example` to `backend/.env`. The
included development credentials are:

```text
Email: admin@tnmla.local
Password: Admin@12345
Recovery code: TNMLA-Recovery@2026
```

`ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` bootstrap the owner only when
the database has no administrator account. After first startup, use **Admin
settings** to change the name, login email, or password; those changes persist
in the database immediately. **Forgot your password?** verifies
`ADMIN_RECOVERY_CODE`, shows only `ADMIN_RECOVERY_HINT`, saves the new password,
invalidates older sessions, and signs the owner in. Old passwords are not
accepted as recovery shortcuts. Replace the recovery values and
`ADMIN_TOKEN_SECRET` before deployment. The
login is checked by FastAPI, not by the browser, so a visitor cannot unlock
editing by changing local browser values.

The admin workspace provides:

- an overview of constituency coverage, contact readiness, vacancies, source
  files, and publishing activity;
- a searchable table for all 234 MLA/constituency records;
- profile, biography, contact, verification-source, and important-person
  editing;
- create, update, password-confirmed remove, and one-click restore controls;
- persistent owner name, email and password settings with older-session
  invalidation;
- an admin-only source registry with paginated JSON record inspection;
- a private audit timeline recording who changed what and when;
- an administrator-only notes workspace, hidden from public navigation and
  protected against direct visitor access;
- a dark admin workspace that shares the public portal's ink-charcoal,
  temple-gold and kumkum visual system; and
- resilient admin loading, so one unavailable optional data panel no longer
  hides the remaining records, notes, settings and content controls.

Saved profile and important-person edits are stored in MySQL and immediately
appear in the public profile response. The API automatically creates the owner
account, reversible-removal, important-person, and audit tables at startup.
Re-running the seed script recreates project content tables, so export any
admin edits you want to keep before re-seeding.

## What changed vs. the static build

- **Real client/server split.** All constituency, district, and ward data
  now lives in MySQL and is served over a REST API — the frontend no longer
  ships a giant hard-coded `data.js`.
- **Notes are administrator-only.** Public visitors do not see Notes in the
  navbar, homepage, footer, MLA cards, or MLA detail pages. Direct access to
  `/notes` passes through the verified admin-session guard. The notes payload
  remains in the administrator browser's `localStorage` and can be exported as
  a JSON backup from the protected workspace.
- **One representative card across the portal.** All 234 constituency records
  now use the same compact circular-photo pattern on Dashboard, All MLAs,
  Directory search, and the MLA detail header. The card keeps party, district,
  constituency and AC data scannable; published contact and biography fields
  remain available on the full profile.
- **Admin-managed important people per MLA.** Every MLA profile can display up
  to four published contacts with name, role, phone, email, and useful notes.
  Visitors receive a read-only view; only the authenticated administrator can
  add, update, or remove these records.
- **English/Tamil translation is app-wide.** Use the language button in the
  navbar to switch every page immediately. The choice is saved in
  `localStorage`, so it remains selected after a refresh. District and
  reservation labels are localized while official MLA/constituency names are
  preserved as supplied by the API.
- **Complete searchable dropdowns.** The navbar, Home/Directory MLA finder and
  All MLAs filters expose all 38 districts, all 234 constituency rows and all
  227 current MLA names in type-to-filter dropdowns. Collector, investment and
  career searches use the same control with their complete packaged lists.
- **Official portraits are included.** MLA cards use the Tamil Nadu Assembly
  NeVA directory portrait URLs, with an initial-letter fallback when
  a source image is unavailable.
- **District collector directory.** A dedicated bilingual page lists all 38
  serving district collectors with official portraits, office address, email,
  phone number, government profile link, and verification date.
- **Private investments and career pathways.** A district-wise explorer covers
  26 source-linked company investments and expansions, with filters for all 38
  districts, sector, status, career type and 45 specializations. Each project
  has a detail page with the published investment/job figures, status, source,
  official careers link where available, example roles, common qualifications
  and skills.
- **Career claims are deliberately separated from vacancies.** The investment
  source may publish a projected job total, but the role/specialization mapping
  is explicitly labelled as career guidance. No row is marked as an active
  vacancy; visitors are directed to the official company careers page to check
  current openings and eligibility.
- **Election-result inputs are removed from every MLA profile.** The old
  visitor-entered winner/runner-up vote fields and winning-margin workflow are
  not rendered anywhere in this build.

## Known gaps to fill in later

- **Official contact coverage:** as of 7 August 2026, the serving-member
  directory publishes a profile and portrait for all 227 current members,
  phone numbers for 223, email addresses for 80, and addresses for 46. The
  application deliberately leaves the unpublished fields empty.

- **Bios**: `seed/extra.json` has sourced biographical detail for 11 of the
  234 MLAs (cabinet ministers and a few others cross-checked against public
  records). The rest show "Not on file yet" until filled in — add entries to
  `extra.json` (keyed by constituency/AC number) and re-run the seed script.
- **Ward/councillor data**: only one sample ward ships (Chennai Corporation,
  Ward 1). Load the full local-body election dataset into the `wards` table
  when you have it — the `/api/wards/search` endpoint and directory UI
  already support it.

## MLA verification

The records were reconciled on **7 August 2026** against two official sources:

- [Election Commission of India — Tamil Nadu Assembly results](https://results.eci.gov.in/ResultAcGenMay2026/statewiseS221.htm) for all 234 election winners and parties.
- [Tamil Nadu Legislative Assembly NeVA — Members Contact Directory](https://tnla.neva.gov.in/ContactDirectory/MenuContactDirec) for the current serving-member list and the contact information published by the Assembly.

The audit found **227 serving members and 7 current vacancies**. The structured
summary is stored in `backend/seed/mla_verification_report.json`. The Assembly
source labels its contact fields as “Permanent Address”, “Mobile Number”, and
“Email”; the UI therefore calls them official published contact details rather
than claiming every phone is a constituency-office landline.
"# tn-mla-portal-app" 
