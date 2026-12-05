# MediCare

A working hospital and pharmacy application with four role-specific workspaces. The frontend uses React 19 and Vite 7. The backend uses Node.js 24, Express 5 and PostgreSQL. The default local configuration runs PostgreSQL through PGlite in the Node process. Set `DATABASE_URL` to use a standalone PostgreSQL server with the same schema and queries.

## Run locally

Install Git and Node.js 24 with npm. On GitHub, copy the repository's HTTPS URL under **Code**. Clone it and open the directory containing `package.json`. If you already have the source folder, start there.

```shell
git clone <repository-https-url> medicare
cd medicare
node --version
npm --version
```

The Node version should begin with `v24.`. In VS Code use **File → Open Folder** and select this directory. From its integrated terminal, install the locked dependencies and start Express. The first start builds the frontend automatically. After editing frontend source, run `npm run build` to refresh the compiled interface.

```powershell
npm ci
npm start
```

Open **http://127.0.0.1:3100**. Express serves both the built interface and the API. First startup creates the database and loads synthetic records. Subsequent runs reuse `.local/postgres`. The seed uses the clinic's current date to populate upcoming appointments and today's queue. Set `PGLITE_DIR` to a new empty directory for an independent demo. Run one server per embedded data directory.

Use the URL printed by the server if you changed the port. Keep the terminal open while using the app. Stop it with Ctrl+C. On Windows, if PowerShell blocks `npm.ps1`, run the same commands with `npm.cmd`. If npm cannot find `package.json`, check that the terminal is inside the cloned repository.

To change configuration, copy `.env.example` to `.env`. An explicit `JWT_SECRET` keeps sessions valid across server restarts. Without one, a restart signs everyone out. Password changes revoke prior sessions. Clinic times use Asia/Kolkata.

The default demo works without an environment file. For a second local instance, create a private `.env` if needed (`Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux). Set both `PORT=3101` and `PGLITE_DIR=.local/vscode-postgres` to give that instance its own port and database. Git ignores `.env` and `.local/`.

### Demo sign-in

Choose a role on the sign-in screen and select **Use demo account**, or enter the matching credentials below. These credentials and all seeded records are for local evaluation.

| Role | Email | Password |
|---|---|---|
| Patient | priya@medicare.in | patient123 |
| Doctor | dr.rao@medicare.in | doctor123 |
| Pharmacist | pharma@medicare.in | pharma123 |
| Admin | admin@medicare.in | admin123 |

### Standalone PostgreSQL

Use this path to evaluate the exported SQL snapshot on a separate database server. The dump was produced by PostgreSQL 18.1 and verified with PostgreSQL 18. Install the PostgreSQL 18 server and command-line tools, start the service, and open a terminal in the repository root. The examples use a local server on port 5432 and the database administrator `postgres`.

1. Create an empty database. If you already use the name `medicare`, choose a new database name and substitute it throughout these steps.

   ```shell
   createdb -h localhost -p 5432 -U postgres medicare
   ```

2. Restore the schema and data, then check the seed counts. Expect 13 users, 6 doctors and 16 medicines.

   ```shell
   psql -X -v ON_ERROR_STOP=1 -h localhost -p 5432 -U postgres -d medicare -f database/medicare_dump.sql
   psql -X -h localhost -p 5432 -U postgres -d medicare -c "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM doctors) AS doctors, (SELECT count(*) FROM medicines) AS medicines;"
   ```

3. Set `DATABASE_URL` in your local `.env`. Replace the placeholders with your database login and URL-encode any special characters in the password.

   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/medicare
   ```

4. Run `npm ci` if this is a fresh checkout, then `npm start`. If the app is already running, stop it with Ctrl+C and restart it to load the connection setting. Open the printed URL and sign in as Admin. The doctor directory should contain six seeded doctors.

The dump preserves its export dates and stock levels. To evaluate **today’s queue** with fresh dates on standalone PostgreSQL, use a second empty database, point `DATABASE_URL` to it, and start the app. On first startup the server applies `database/schema.sql` and `database/seed.sql` to that database.

## Review the workflows

[Watch the narrated walkthrough (3 min 43 sec)](docs/media/medicare-walkthrough.mp4). It follows one appointment through booking, prescription, checkout and fulfilment, then shows how the server handles insufficient stock. The recording uses synthetic speech and extends Dr. Rao's hours in its disposable database for the evening visit.

![Patient dashboard showing the next appointment and current prescriptions](docs/media/patient-overview.png)

[Admin overview](docs/media/admin-overview.png) · [Doctor directory](docs/media/doctor-directory.png) · [Mobile directory](docs/media/mobile-directory.png)

1. **Patient** — search for a doctor by name, specialty or symptom. Choose an available time, enter a reason and book. Open the appointment details to reschedule or cancel.
2. **Doctor** — open today's queue, select a confirmed visit, mark it complete, then write a prescription. Select catalogue medicines and enter dose, frequency, duration and quantity. The editor also supports ordering a lab test.
3. **Patient** — open the prescription, add its medicines to the cart and check out. View the new order or print the prescription. Book lab tests from the test catalogue.
4. **Pharmacist** — check stock, create or update catalogue entries, archive medicines and mark pending orders delivered.
5. **Admin** — review live counts, revenue, seven-day appointment activity, departmental patient counts and stock alerts. Export the dashboard as CSV, manage accounts or release a sample lab report.

## Data integrity

- Partial unique indexes enforce one active appointment per doctor and per patient at a given time. Cancelled slots can be reused. A reschedule that conflicts leaves the original visit intact.
- Appointment writes validate clinic hours, the weekday, clinic-local time and doctor availability. Updating clinic hours checks existing future bookings. Deactivating a doctor removes them from search and preserves their existing visits for admin follow-up.
- Prescriptions belong to completed appointments. The database enforces matching doctor and patient identities. Medicine archival and account deactivation preserve clinical and financial history.
- Checkout locks medicine rows in ID order. All stock updates, order lines and the order total commit together. The backend rejects expired, archived and insufficient stock. Orders retain their purchase prices.
- Revenue includes consultation fees captured at booking for completed visits and totals from non-cancelled medicine orders. Lab fees are displayed separately.

## Source and verification

| Location | Contents |
|---|---|
| `frontend/` | React workspaces, forms, routing and responsive layout |
| `backend/` | Express API, authentication, PostgreSQL access and workflow tests |
| `database/` | Schema, synthetic seed records and restorable SQL dump |
| `docs/API.md` | HTTP API reference and entity relationship diagram |

Run `npm test` for the API integration workflow. The test starts a fresh in-memory PostgreSQL database, exercises all four roles and checks simultaneous bookings, ownership, checkout rollback, lab reports and password-session invalidation. It can run alongside the main app.

## Evaluation limits

Lab reports contain illustrative text. Payments, prescriptions and fulfilment are recorded locally. There are no payment gateway, clinical decision-support or messaging integrations. Revenue reflects recorded activity rather than settled payments. Built-in demo credentials and single-process embedded storage are intended for evaluation with synthetic data.

