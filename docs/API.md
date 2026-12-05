# HTTP API

The application serves its browser interface and JSON API on the same origin. All routes below are relative to `/api`. Send `Content-Type: application/json` for writes. Protected routes require `Authorization: Bearer <token>`. The server reads the current account and role for every request. Dates and times for appointments use the clinic timezone, Asia/Kolkata.

| Resource | Methods and behavior |
|---|---|
| `/register`, `/login` | POST registration accepts name, email, phone and password. Login accepts email, password and optional role. Both return a token and user. Public registration always creates a patient. |
| `/demo` | GET seeded account names, roles and email addresses. |
| `/specializations` | Patient and admin GET searchable, paginated specialties offered by available doctors. |
| `/me`, `/me/password` | GET or PATCH your profile. PUT current_password and new_password to replace your password and receive a replacement JWT. |
| `/users`, `/users/:id` | Admin lists, creates and edits accounts. PATCH is_active to retire or reactivate an account. Filter the list by role. |
| `/doctors`, `/doctors/:id` | Patient and admin directory and profile. Filters include specialization, min_experience, min_rating, min_fee, max_fee and availability (today or tomorrow). Sort by rating, fee or experience. Text search includes symptoms. |
| `/doctors/:id/slots?date=YYYY-MM-DD` | Returns clinic times with availability flags. Clinic hours and weekly off days come from the doctor's profile. |
| `/appointments`, `/appointments/:id` | GET scoped visits, optionally filtered by period (past, upcoming, today). POST doctor_id, appointment_date, slot_time and reason. Admin also supplies patient_id. PATCH a new date and time or an allowed status. |
| `/prescriptions` | GET scoped prescriptions with line items. Doctor or admin POSTs appointment_id, notes and items (medicine_id, dose, frequency, duration, quantity) to create or revise a completed visit's prescription. |
| `/medicines`, `/medicines/:id` | Authenticated catalogue. Pharmacy staff and admins can POST or PATCH name, category, description, price, stock and expiry_date. DELETE archives the medicine. |
| `/orders`, `/orders/:id` | Patient POSTs items (medicine_id, qty) and optional prescription_id. Prices come from the catalogue. GET lists scoped orders. Pharmacy staff and admins PATCH status to DELIVERED. |
| `/lab-tests`, `/labs` | GET available tests or scoped bookings. POST lab_test_id and booking_date to /labs. Doctors also specify their appointment_id. Admins specify patient_id. |
| `/labs/:id`, `/labs/:id/report` | Admin PATCHes status from BOOKED to SAMPLE_COLLECTED to REPORT_READY. GET report streams an access-controlled sample PDF. |
| `/dashboard` | GET live metrics and role-specific data. Admin responses include daily activity and department counts. |

Record lists accept `q`, `page` and `limit` (1–100). They return `{items, total, page, page_size}`. Errors return `{error}` with 400 for invalid data, 401 for an invalid session, 403 for a disallowed role, 404 for missing or inaccessible records, and 409 for conflicts.

## Relationships

```mermaid
erDiagram
    users ||--o| doctors : has
    users ||--o| patients : has
    doctors ||--o{ appointments : sees
    patients ||--o{ appointments : books
    appointments ||--o| prescriptions : documents
    prescriptions ||--|{ prescription_items : contains
    medicines ||--o{ prescription_items : references
    patients ||--o{ orders : places
    prescriptions o|--o{ orders : supplies
    orders ||--|{ order_items : contains
    medicines ||--o{ order_items : references
    patients ||--o{ lab_bookings : schedules
    lab_tests ||--o{ lab_bookings : identifies
    appointments o|--o{ lab_bookings : requests
```

