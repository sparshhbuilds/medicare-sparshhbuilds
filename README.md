# MediCare - Smart Hospital and Pharmacy Management System

Hospital and pharmacy web application with Patient, Doctor, Pharmacist, and Admin workspaces.

## Tech choices and versions

| Layer | Choice | Version |
|---|---|---|
| Frontend | React, Vite | React 19.3.1, Vite 7.3.8 |
| Backend | Node.js, Express | Node.js 24.x (tested with 24.12.0), Express 5.3.0 |
| Database | PostgreSQL | PGlite 0.3.16 for local use; SQL dump exported with PostgreSQL 18.1 |
| Authentication | JWT, bcrypt | jsonwebtoken 9.0.3, bcryptjs 3.0.3 |

## Features

| Workspace | Features |
|---|---|
| Patient | Search, filter, sort, and book doctors; cancel or reschedule visits; view prescriptions; order medicines; book lab tests and download ready reports. |
| Doctor | View today's queue; mark visits complete or no-show; write prescriptions; request lab tests; edit profile, fees, and clinic timings. |
| Pharmacist | Manage medicine catalogue, stock, and expiry; see low-stock alerts; fulfil pending orders. |
| Admin | View live metrics and charts; manage accounts and doctors; review appointments, orders, and labs; export dashboard CSV. |

JWT and role checks protect API routes. Database constraints prevent duplicate active appointment slots. Checkout checks stock inside a transaction and deducts it when an order is placed.

## Screenshots

### Patient workspace — Priya Sharma

![Patient dashboard for Priya Sharma](docs/media/patient-overview.png)

### Doctor workspace — Dr. Arjun Rao

![Doctor dashboard for Dr. Arjun Rao](docs/media/doctor-overview.png)

### Pharmacist workspace — Riya Nair

![Pharmacist dashboard for Riya Nair](docs/media/pharmacist-overview.png)

### Admin workspace — Anika Menon

![Admin dashboard for Anika Menon](docs/media/admin-overview.png)

## Setup (about 10 minutes)

### Quick local setup

1. Install Git and Node.js 24 with npm. In VS Code, open a terminal and clone the public repository:

   ```sh
   git clone https://github.com/sparshhbuilds/medicare-sparshhbuilds.git medicare
   cd medicare
   node --version
   ```

2. Run these commands from the folder containing `package.json`:

   ```sh
   npm ci
   npm start
   ```

3. Open <http://127.0.0.1:3100>. Express serves the frontend and API on port **3100**. The first start builds the frontend, creates `.local/postgres`, and loads `database/schema.sql` and `database/seed.sql`. PostgreSQL does not need a separate installation for this quick setup. Stop the server with **Ctrl+C**.

The default setup needs no `.env` file. On Windows PowerShell, use `npm.cmd ci` and `npm.cmd start` if execution policy blocks `npm.ps1`. After editing `frontend/`, run `npm run build` and restart `npm start` to see the updated interface.

### Ports and environment

Copy `.env.example` to `.env` only when changing settings (`Copy-Item .env.example .env` in PowerShell, or `cp .env.example .env` in Git Bash/macOS/Linux). `.env` is ignored by Git.

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` | Address used by Express |
| `PORT` | `3100` | Frontend and API port |
| `PGLITE_DIR` | `.local/postgres` | Embedded PostgreSQL data directory |
| `DATABASE_URL` | unset | Connect to standalone PostgreSQL instead of PGlite |
| `JWT_SECRET` | generated at startup | Keep sign-in sessions valid across restarts when set explicitly |

For another local instance, use both a different `PORT` and a different `PGLITE_DIR`. Clinic dates and times use Asia/Kolkata.

### Restore the SQL dump on standalone PostgreSQL

Install PostgreSQL **18** and its command-line tools. From the repository root, create an empty database and restore the submitted schema and data:

```sh
createdb -h localhost -p 5432 -U postgres medicare
psql -X -v ON_ERROR_STOP=1 -h localhost -p 5432 -U postgres -d medicare -f database/medicare_dump.sql
```

In a local `.env`, set your actual database credentials (URL-encode special characters in the password):

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/medicare
```

Then run `npm ci` and `npm start`, and open <http://127.0.0.1:3100>. The dump includes schema and data; expect **13 users, 6 doctors, and 16 medicines**. To check the restore:

```sh
psql -X -h localhost -p 5432 -U postgres -d medicare -c "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM doctors) AS doctors, (SELECT count(*) FROM medicines) AS medicines;"
```

The dump keeps its original appointment dates. For appointments relative to the day you run the app, use the quick local setup or connect to a second empty PostgreSQL database so the app applies `schema.sql` and `seed.sql` on first startup.

## Demo logins

Choose the role on the sign-in page, then use **Use demo account** or enter the credentials below.

| Role | Email | Password |
|---|---|---|
| Patient | `priya@medicare.in` | `patient123` |
| Doctor | `dr.rao@medicare.in` | `doctor123` |
| Pharmacist | `pharma@medicare.in` | `pharma123` |
| Admin | `admin@medicare.in` | `admin123` |

## Folder structure

```text
medicare/
├── frontend/                 React UI and browser entry point
├── backend/                  Express API, authentication, and integration test
├── database/
│   ├── schema.sql            Tables, keys, and indexes
│   ├── seed.sql              Demo records
│   └── medicare_dump.sql     Restorable PostgreSQL schema and data
├── docs/                     API reference and screenshots
├── .env.example              Optional environment settings
├── package.json              Install, build, start, and test scripts
└── README.md
```

`node_modules/`, `dist/`, `.local/`, and `.env` are ignored by Git.

## Database ER diagram

**PK** = primary key; **FK** = foreign key; **UK** = unique key. Lines show table relationships.

```mermaid
erDiagram
    users ||--o| doctors : profile
    users ||--o| patients : profile
    patients ||--o{ appointments : books
    doctors ||--o{ appointments : sees
    appointments ||--o| prescriptions : documents
    patients ||--o{ prescriptions : receives
    doctors ||--o{ prescriptions : writes
    prescriptions ||--o{ prescription_items : contains
    medicines ||--o{ prescription_items : prescribed
    patients ||--o{ orders : places
    prescriptions |o--o{ orders : supplies
    orders ||--o{ order_items : contains
    medicines ||--o{ order_items : purchased
    patients ||--o{ lab_bookings : books
    lab_tests ||--o{ lab_bookings : selected
    appointments |o--o{ lab_bookings : requests

    users {
        serial id PK
        text email UK
    }
    doctors {
        serial id PK
        integer user_id FK, UK
    }
    patients {
        serial id PK
        integer user_id FK, UK
    }
    appointments {
        serial id PK
        integer patient_id FK
        integer doctor_id FK
    }
    prescriptions {
        serial id PK
        integer appointment_id FK, UK
        integer doctor_id FK
        integer patient_id FK
    }
    medicines {
        serial id PK
    }
    prescription_items {
        serial id PK
        integer prescription_id FK
        integer medicine_id FK
    }
    orders {
        serial id PK
        integer patient_id FK
        integer prescription_id FK
    }
    order_items {
        serial id PK
        integer order_id FK
        integer medicine_id FK
    }
    lab_tests {
        serial id PK
        text name UK
    }
    lab_bookings {
        serial id PK
        integer patient_id FK
        integer lab_test_id FK
        integer appointment_id FK
    }
```

The schema also enforces one non-cancelled appointment per doctor and per patient at a given time. See [the full schema](database/schema.sql) and [API reference](docs/API.md).

## Walkthrough and verification

[Watch the narrated walkthrough](https://drive.google.com/file/d/1JvVD7plLls1qcxE1Z7FYEHlw-TqNb9rp/view?usp=sharing). It follows one appointment through booking, prescription, checkout and fulfilment, then shows how the server handles insufficient stock.

Run `npm test` from the repository root. The integration test covers all four roles, simultaneous booking attempts, stock rollback, access control, and password session invalidation.

## Limitations

- Payments, email/SMS, and clinical decision support are not integrated.
- Lab reports contain illustrative content.
- Embedded PGlite storage is for a single local app process; use standalone PostgreSQL for a shared deployment.
