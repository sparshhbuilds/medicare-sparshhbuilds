CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
    password_hash TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '' CHECK (phone = '' OR phone ~ '^[0-9]{10}$'),
    address TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('ADMIN','DOCTOR','PATIENT','PHARMACIST')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE doctors (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    specialization TEXT NOT NULL,
    qualifications TEXT NOT NULL DEFAULT '',
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    consultation_fee NUMERIC(10,2) NOT NULL CHECK (consultation_fee >= 0),
    rating NUMERIC(2,1) NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    bio TEXT NOT NULL DEFAULT '',
    symptoms TEXT NOT NULL DEFAULT '',
    timings JSONB NOT NULL DEFAULT '{"start":"09:00","end":"17:00","slot_minutes":30,"weekly_off":[0]}',
    is_available BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX doctors_specialization ON doctors(lower(specialization));

CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    age INTEGER CHECK (age BETWEEN 0 AND 130),
    gender TEXT NOT NULL DEFAULT '',
    blood_group TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    allergies TEXT NOT NULL DEFAULT '',
    emergency_contact TEXT NOT NULL DEFAULT ''
);

CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    doctor_id INTEGER NOT NULL REFERENCES doctors(id),
    appointment_date DATE NOT NULL,
    slot_time TIME NOT NULL,
    reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
    consultation_fee NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED','COMPLETED','CANCELLED','NO_SHOW')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, doctor_id, patient_id)
);
CREATE UNIQUE INDEX appointments_doctor_slot ON appointments(doctor_id, appointment_date, slot_time) WHERE status <> 'CANCELLED';
CREATE UNIQUE INDEX appointments_patient_slot ON appointments(patient_id, appointment_date, slot_time) WHERE status <> 'CANCELLED';
CREATE INDEX appointments_calendar ON appointments(appointment_date, slot_time);

CREATE TABLE prescriptions (
    id SERIAL PRIMARY KEY,
    appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id),
    doctor_id INTEGER NOT NULL REFERENCES doctors(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (appointment_id, doctor_id, patient_id) REFERENCES appointments(id, doctor_id, patient_id),
    UNIQUE (id, patient_id)
);
CREATE INDEX prescriptions_patient ON prescriptions(patient_id);

CREATE TABLE medicines (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    expiry_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE prescription_items (
    id SERIAL PRIMARY KEY,
    prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medicine_id INTEGER NOT NULL REFERENCES medicines(id),
    dose TEXT NOT NULL,
    frequency TEXT NOT NULL,
    duration TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX prescription_items_parent ON prescription_items(prescription_id);

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    prescription_id INTEGER REFERENCES prescriptions(id),
    total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DELIVERED','CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (prescription_id, patient_id) REFERENCES prescriptions(id, patient_id)
);
CREATE INDEX orders_patient ON orders(patient_id);
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    medicine_id INTEGER NOT NULL REFERENCES medicines(id),
    qty INTEGER NOT NULL CHECK (qty > 0),
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    UNIQUE (order_id, medicine_id)
);

CREATE TABLE lab_tests (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    turnaround_hours INTEGER NOT NULL CHECK (turnaround_hours > 0)
);
CREATE TABLE lab_bookings (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    lab_test_id INTEGER NOT NULL REFERENCES lab_tests(id),
    appointment_id INTEGER REFERENCES appointments(id),
    booking_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','SAMPLE_COLLECTED','REPORT_READY')),
    report_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX lab_bookings_patient ON lab_bookings(patient_id);
