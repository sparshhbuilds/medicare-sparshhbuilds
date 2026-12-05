# MediCare

A working hospital and pharmacy application with four role-specific workspaces. The frontend uses React 19 and Vite 7. The backend uses Node.js 24, Express 5 and PostgreSQL. The default local configuration runs PostgreSQL through PGlite in the Node process. Set `DATABASE_URL` to use a standalone PostgreSQL server with the same schema and queries.

[Run locally](#run-locally) · [Demo accounts](#demo-sign-in) · [Restore the SQL dump](#standalone-postgresql) · [Try the workflow](#review-the-workflows) · [Desktop workspaces](#desktop-workspaces) · [Database model](#database-model) · [Run the tests](#source-and-verification)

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

Sign out between roles. On a freshly seeded database, follow Priya’s visit through these five workspaces and actions.

| Step | Action | What to check |
|---|---|---|
| 1. Patient | Sign in as Priya, search for Rao under **Find a doctor**, choose a free time, enter a reason and confirm. | The confirmation contains an appointment number. The same time is occupied when you reopen booking for that doctor and date. |
| 2. Doctor | Sign in as Dr. Rao, open today’s appointments, complete Priya’s visit and write a prescription for two units of an in-stock medicine. | The completed visit links to the prescription. If the new booking is on a future day, use Priya’s seeded appointment for today to test the rest of the workflow. |
| 3. Patient | Open the new prescription, choose **Order medicines**, check the catalogue stock, then open the cart and place the order. | A pending order appears. The prescription also supports printing or saving as a PDF. |
| 4. Pharmacist | Find the same medicine in **Pharmacy**, then open the pending order and mark it delivered. | Stock is two units lower than before checkout. The patient can see the delivery status. |
| 5. Admin | Open the hospital overview and export the CSV. | The appointment chart, department counts and revenue come from the database. The export includes the dashboard metrics. |

For the lab flow, book a test as Priya. As Admin, advance it from **Booked** to **Sample collected** and then **Report ready**. Return to Priya’s lab bookings and download the sample PDF.

## Desktop workspaces

### Patient workspace · Priya Sharma

![Upcoming appointments, recent visits and lab reports in the patient workspace for Priya Sharma](docs/media/patient-overview.png)

### Doctor workspace · Dr. Arjun Rao

![Daily appointment queue and prescription activity in the doctor workspace for Dr. Arjun Rao](docs/media/doctor-overview.png)

### Pharmacist workspace · Riya Nair

![Medicine inventory, pending orders and stock alerts in the pharmacist workspace for Riya Nair](docs/media/pharmacist-overview.png)

### Admin workspace · Anika Menon

![Hospital activity, departmental patient counts and revenue in the admin workspace for Anika Menon](docs/media/admin-overview.png)

## Database model

Follow a visit from the patient and doctor profiles through the appointment, prescription, medicine order and lab booking. Each box shows the columns that identify or connect its records. **PK** means primary key, **FK** foreign key and **UK** individually unique key.

```mermaid
erDiagram
    users ||..o| doctors : "has doctor profile"
    users ||..o| patients : "has patient profile"
    patients ||..o{ appointments : "books"
    doctors ||..o{ appointments : "sees"
    appointments ||..o| prescriptions : "documents visit"
    patients ||..o{ prescriptions : "receives"
    doctors ||..o{ prescriptions : "writes"
    prescriptions ||..o{ prescription_items : "lists"
    medicines ||..o{ prescription_items : "prescribed as"
    patients ||..o{ orders : "places"
    prescriptions |o..o{ orders : "may supply"
    orders ||..o{ order_items : "contains"
    medicines ||..o{ order_items : "purchased as"
    patients ||..o{ lab_bookings : "undergoes"
    lab_tests ||..o{ lab_bookings : "scheduled as"
    appointments |o..o{ lab_bookings : "may request"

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

A circle at a line end allows zero records, a bar means one, and a fork means many. For example, one appointment can have zero or one prescription. An order always belongs to a patient and can optionally reference a prescription.

<details>
<summary>All tables and columns, with PostgreSQL types</summary>

| Table | Columns in schema order |
|---|---|
| `users` | `id serial`, `name text`, `email text`, `password_hash text`, `phone text`, `address text`, `role text`, `is_active boolean`, `token_version integer`, `created_at timestamptz`, `updated_at timestamptz` |
| `doctors` | `id serial`, `user_id integer`, `specialization text`, `qualifications text`, `experience_years integer`, `consultation_fee numeric(10,2)`, `rating numeric(2,1)`, `bio text`, `symptoms text`, `timings jsonb`, `is_available boolean` |
| `patients` | `id serial`, `user_id integer`, `age integer`, `gender text`, `blood_group text`, `address text`, `allergies text`, `emergency_contact text` |
| `appointments` | `id serial`, `patient_id integer`, `doctor_id integer`, `appointment_date date`, `slot_time time`, `reason text`, `consultation_fee numeric(10,2)`, `status text`, `created_at timestamptz` |
| `prescriptions` | `id serial`, `appointment_id integer`, `doctor_id integer`, `patient_id integer`, `notes text`, `created_at timestamptz` |
| `medicines` | `id serial`, `name text`, `category text`, `description text`, `price numeric(10,2)`, `stock integer`, `expiry_date date`, `is_active boolean` |
| `prescription_items` | `id serial`, `prescription_id integer`, `medicine_id integer`, `dose text`, `frequency text`, `duration text`, `quantity integer` |
| `orders` | `id serial`, `patient_id integer`, `prescription_id integer`, `total_amount numeric(12,2)`, `status text`, `created_at timestamptz` |
| `order_items` | `id serial`, `order_id integer`, `medicine_id integer`, `qty integer`, `price numeric(10,2)` |
| `lab_tests` | `id serial`, `name text`, `description text`, `price numeric(10,2)`, `turnaround_hours integer` |
| `lab_bookings` | `id serial`, `patient_id integer`, `lab_test_id integer`, `appointment_id integer`, `booking_date date`, `status text`, `report_url text`, `created_at timestamptz` |

</details>

### Keys spanning multiple columns

| Child columns | Referenced unique key | Rule enforced |
|---|---|---|
| `prescriptions(appointment_id, doctor_id, patient_id)` | `appointments(id, doctor_id, patient_id)` | A prescription must name the same doctor and patient as its visit. |
| `orders(prescription_id, patient_id)` | `prescriptions(id, patient_id)` | When an order references a prescription, both must belong to the same patient. |

Two partial unique indexes reserve each non-cancelled appointment slot, one on `(doctor_id, appointment_date, slot_time)` and one on `(patient_id, appointment_date, slot_time)`. The unique pair `order_items(order_id, medicine_id)` gives each medicine one line per order. Deleting a prescription or an order cascades to its own line items. [Full SQL schema](database/schema.sql)

## Data integrity

- Partial unique indexes enforce one active appointment per doctor and per patient at a given time. Cancelled slots can be reused. A reschedule that conflicts leaves the original visit intact.
- Appointment writes validate clinic hours, the weekday, clinic-local time and doctor availability. Updating clinic hours checks existing future bookings. Deactivating a doctor removes them from search and preserves their existing visits for admin follow-up.
- Prescriptions belong to completed appointments. The database enforces matching doctor and patient identities. Medicine archival and account deactivation preserve clinical and financial history.
- Checkout locks medicine rows in ID order. All stock updates, order lines and the order total commit together. The backend rejects expired, archived and insufficient stock. Orders retain their purchase prices.
- Revenue includes consultation fees captured at booking for completed visits and totals from non-cancelled medicine orders. Lab fees are displayed separately.
- The patient dashboard counts a prescription as active for pharmacy fulfilment until its first linked, non-cancelled order. Its instructions remain available in the prescription history. Recent visits show elapsed appointment times in the clinic timezone.

## Source and verification

| Location | Contents |
|---|---|
| `frontend/` | React workspaces, forms, routing and responsive layout |
| `backend/` | Express API, authentication, PostgreSQL access and workflow tests |
| `database/` | Schema, synthetic seed records and restorable SQL dump |
| `docs/API.md` | HTTP API reference and entity relationship diagram |

From the repository root, run:

```shell
npm test
```

The runner starts a separate HTTP server on an automatically assigned port and creates a fresh in-memory PostgreSQL database. It can run while the demo is open. A passing run reports one integration test, **Four-role hospital workflow and transaction boundaries**, with zero failures.

That test includes checks that are hard to reproduce manually: two patients requesting the same slot receive one confirmation and one conflict; a failed multi-item checkout rolls back earlier stock deductions; another patient cannot retrieve a ready lab report; changing a password invalidates the previous session. The checks are in [the integration test](backend/flow.test.js). Endpoint details and the entity relationship diagram are in [the API reference](docs/API.md).

## Evaluation limits

Lab reports contain illustrative text. Payments, prescriptions and fulfilment are recorded locally. There are no payment gateway, clinical decision-support or messaging integrations. Revenue reflects recorded activity rather than settled payments. Built-in demo credentials and single-process embedded storage are intended for evaluation with synthetic data.

## Publishing the evaluation repository

The local `main` branch contains the project history. In GitHub, create an empty **public** repository named `medicare-<yourname>`. Leave the README, license and gitignore options unchecked. From this project directory, review the local state and check that the submission files are tracked:

```shell
git status --short --branch
git log --oneline --reverse
git ls-files database/medicare_dump.sql docs/media/medicare-walkthrough.mp4
git remote -v
```

For a repository with no configured remote, replace `YOUR-USERNAME` and `YOUR-REPO` below with the values from your new GitHub repository. These commands publish all commits on `main`.

```shell
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git remote -v
git push -u origin main
```



