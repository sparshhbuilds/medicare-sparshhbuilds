--
-- PostgreSQL database dump
--

\restrict r07IIMjIHkHbXjjoz34aESoL8qnZB9bxBjnetyfkw27eDvyGGgQ9wfG9JtJ4gco

-- Dumped from database version 18.1
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id integer NOT NULL,
    patient_id integer NOT NULL,
    doctor_id integer NOT NULL,
    appointment_date date NOT NULL,
    slot_time time without time zone NOT NULL,
    reason text NOT NULL,
    consultation_fee numeric(10,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'CONFIRMED'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT appointments_consultation_fee_check CHECK ((consultation_fee >= (0)::numeric)),
    CONSTRAINT appointments_reason_check CHECK ((length(TRIM(BOTH FROM reason)) > 0)),
    CONSTRAINT appointments_status_check CHECK ((status = ANY (ARRAY['CONFIRMED'::text, 'COMPLETED'::text, 'CANCELLED'::text, 'NO_SHOW'::text])))
);


--
-- Name: appointments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.appointments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: appointments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.appointments_id_seq OWNED BY public.appointments.id;


--
-- Name: doctors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctors (
    id integer NOT NULL,
    user_id integer NOT NULL,
    specialization text NOT NULL,
    qualifications text DEFAULT ''::text NOT NULL,
    experience_years integer DEFAULT 0 NOT NULL,
    consultation_fee numeric(10,2) NOT NULL,
    rating numeric(2,1) DEFAULT 5 NOT NULL,
    bio text DEFAULT ''::text NOT NULL,
    symptoms text DEFAULT ''::text NOT NULL,
    timings jsonb DEFAULT '{"end": "17:00", "start": "09:00", "weekly_off": [0], "slot_minutes": 30}'::jsonb NOT NULL,
    is_available boolean DEFAULT true NOT NULL,
    CONSTRAINT doctors_consultation_fee_check CHECK ((consultation_fee >= (0)::numeric)),
    CONSTRAINT doctors_experience_years_check CHECK ((experience_years >= 0)),
    CONSTRAINT doctors_rating_check CHECK (((rating >= (1)::numeric) AND (rating <= (5)::numeric)))
);


--
-- Name: doctors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.doctors_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: doctors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.doctors_id_seq OWNED BY public.doctors.id;


--
-- Name: lab_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_bookings (
    id integer NOT NULL,
    patient_id integer NOT NULL,
    lab_test_id integer NOT NULL,
    appointment_id integer,
    booking_date date NOT NULL,
    status text DEFAULT 'BOOKED'::text NOT NULL,
    report_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lab_bookings_status_check CHECK ((status = ANY (ARRAY['BOOKED'::text, 'SAMPLE_COLLECTED'::text, 'REPORT_READY'::text])))
);


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_bookings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_bookings_id_seq OWNED BY public.lab_bookings.id;


--
-- Name: lab_tests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_tests (
    id integer NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    price numeric(10,2) NOT NULL,
    turnaround_hours integer NOT NULL,
    CONSTRAINT lab_tests_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT lab_tests_turnaround_hours_check CHECK ((turnaround_hours > 0))
);


--
-- Name: lab_tests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_tests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_tests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_tests_id_seq OWNED BY public.lab_tests.id;


--
-- Name: medicines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medicines (
    id integer NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    price numeric(10,2) NOT NULL,
    stock integer NOT NULL,
    expiry_date date NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT medicines_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT medicines_stock_check CHECK ((stock >= 0))
);


--
-- Name: medicines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.medicines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: medicines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.medicines_id_seq OWNED BY public.medicines.id;


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id integer NOT NULL,
    order_id integer NOT NULL,
    medicine_id integer NOT NULL,
    qty integer NOT NULL,
    price numeric(10,2) NOT NULL,
    CONSTRAINT order_items_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT order_items_qty_check CHECK ((qty > 0))
);


--
-- Name: order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_items_id_seq OWNED BY public.order_items.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    patient_id integer NOT NULL,
    prescription_id integer,
    total_amount numeric(12,2) NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT orders_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'DELIVERED'::text, 'CANCELLED'::text]))),
    CONSTRAINT orders_total_amount_check CHECK ((total_amount >= (0)::numeric))
);


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patients (
    id integer NOT NULL,
    user_id integer NOT NULL,
    age integer,
    gender text DEFAULT ''::text NOT NULL,
    blood_group text DEFAULT ''::text NOT NULL,
    address text DEFAULT ''::text NOT NULL,
    allergies text DEFAULT ''::text NOT NULL,
    emergency_contact text DEFAULT ''::text NOT NULL,
    CONSTRAINT patients_age_check CHECK (((age >= 0) AND (age <= 130)))
);


--
-- Name: patients_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.patients_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: patients_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.patients_id_seq OWNED BY public.patients.id;


--
-- Name: prescription_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_items (
    id integer NOT NULL,
    prescription_id integer NOT NULL,
    medicine_id integer NOT NULL,
    dose text NOT NULL,
    frequency text NOT NULL,
    duration text NOT NULL,
    quantity integer NOT NULL,
    CONSTRAINT prescription_items_quantity_check CHECK ((quantity > 0))
);


--
-- Name: prescription_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prescription_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prescription_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prescription_items_id_seq OWNED BY public.prescription_items.id;


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescriptions (
    id integer NOT NULL,
    appointment_id integer NOT NULL,
    doctor_id integer NOT NULL,
    patient_id integer NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: prescriptions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prescriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prescriptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prescriptions_id_seq OWNED BY public.prescriptions.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    phone text DEFAULT ''::text NOT NULL,
    address text DEFAULT ''::text NOT NULL,
    role text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    token_version integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_email_check CHECK ((email = lower(TRIM(BOTH FROM email)))),
    CONSTRAINT users_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0)),
    CONSTRAINT users_phone_check CHECK (((phone = ''::text) OR (phone ~ '^[0-9]{10}$'::text))),
    CONSTRAINT users_role_check CHECK ((role = ANY (ARRAY['ADMIN'::text, 'DOCTOR'::text, 'PATIENT'::text, 'PHARMACIST'::text])))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: appointments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments ALTER COLUMN id SET DEFAULT nextval('public.appointments_id_seq'::regclass);


--
-- Name: doctors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors ALTER COLUMN id SET DEFAULT nextval('public.doctors_id_seq'::regclass);


--
-- Name: lab_bookings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings ALTER COLUMN id SET DEFAULT nextval('public.lab_bookings_id_seq'::regclass);


--
-- Name: lab_tests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests ALTER COLUMN id SET DEFAULT nextval('public.lab_tests_id_seq'::regclass);


--
-- Name: medicines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medicines ALTER COLUMN id SET DEFAULT nextval('public.medicines_id_seq'::regclass);


--
-- Name: order_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items ALTER COLUMN id SET DEFAULT nextval('public.order_items_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: patients id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients ALTER COLUMN id SET DEFAULT nextval('public.patients_id_seq'::regclass);


--
-- Name: prescription_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items ALTER COLUMN id SET DEFAULT nextval('public.prescription_items_id_seq'::regclass);


--
-- Name: prescriptions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions ALTER COLUMN id SET DEFAULT nextval('public.prescriptions_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.appointments (id, patient_id, doctor_id, appointment_date, slot_time, reason, consultation_fee, status, created_at) FROM stdin;
1	1	1	2026-12-06	10:00:00	Routine follow-up	950.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
2	5	1	2026-12-04	14:30:00	Annual review	950.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
3	2	1	2026-12-04	11:00:00	Cardiology follow-up	950.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
4	1	1	2026-12-04	09:30:00	Review test results	950.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
5	1	1	2026-11-28	10:00:00	Annual heart review	950.00	COMPLETED	2026-12-04 18:49:34.371815+05:30
6	3	2	2026-12-01	14:00:00	Skin review	750.00	COMPLETED	2026-12-04 18:49:34.371815+05:30
7	2	3	2026-12-08	11:30:00	Growth review	700.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
8	4	4	2026-12-02	10:30:00	Knee follow-up	850.00	COMPLETED	2026-12-04 18:49:34.371815+05:30
9	5	5	2026-12-03	09:00:00	Routine check-up	500.00	CANCELLED	2026-12-04 18:49:34.371815+05:30
10	1	5	2026-11-30	11:00:00	Routine check-up	500.00	COMPLETED	2026-12-04 18:49:34.371815+05:30
11	3	6	2026-12-04	12:00:00	Follow-up visit	1100.00	CONFIRMED	2026-12-04 18:49:34.371815+05:30
12	2	6	2026-12-03	15:00:00	Follow-up consultation	1100.00	NO_SHOW	2026-12-04 18:49:34.371815+05:30
\.


--
-- Data for Name: doctors; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.doctors (id, user_id, specialization, qualifications, experience_years, consultation_fee, rating, bio, symptoms, timings, is_available) FROM stdin;
1	2	Cardiologist	MBBS, MD, DM Cardiology	16	950.00	4.9	Dr. Rao sees adults for preventive heart care and cardiovascular follow-up.	heart chest palpitations blood pressure	{"end": "17:00", "start": "09:00", "weekly_off": [], "slot_minutes": 30}	t
2	3	Dermatologist	MBBS, MD Dermatology	11	750.00	4.8	Dr. Shah specialises in outpatient skin, hair and nail consultations.	skin rash acne itching hair	{"end": "16:00", "start": "10:00", "weekly_off": [0], "slot_minutes": 30}	t
3	4	Pediatrician	MBBS, MD Pediatrics	14	700.00	4.9	Dr. Kapoor supports children and their families through regular check-ups and follow-up visits.	child baby growth vaccination	{"end": "16:00", "start": "09:00", "weekly_off": [1], "slot_minutes": 30}	t
4	5	Orthopedic	MBBS, MS Orthopedics	12	850.00	4.7	Dr. Iyer sees patients for joint care, sports injuries and recovery reviews.	joint knee bone fracture back pain	{"end": "15:00", "start": "09:00", "weekly_off": [0], "slot_minutes": 30}	t
5	6	General Physician	MBBS, MD Internal Medicine	9	500.00	4.8	Dr. Sethi provides primary care and coordinates ongoing care for adults.	fever cough cold headache fatigue	{"end": "17:00", "start": "08:00", "weekly_off": [2], "slot_minutes": 30}	t
6	7	Neurologist	MBBS, MD, DM Neurology	18	1100.00	4.9	Dr. Mehta runs general neurology clinics and follow-up consultations.	migraine seizure numbness dizziness	{"end": "18:00", "start": "10:00", "weekly_off": [0], "slot_minutes": 30}	t
\.


--
-- Data for Name: lab_bookings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_bookings (id, patient_id, lab_test_id, appointment_id, booking_date, status, report_url, created_at) FROM stdin;
1	1	1	\N	2026-12-01	REPORT_READY	\N	2026-12-04 18:49:34.443868+05:30
2	2	2	\N	2026-12-04	SAMPLE_COLLECTED	\N	2026-12-04 18:49:34.443868+05:30
\.


--
-- Data for Name: lab_tests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_tests (id, name, description, price, turnaround_hours) FROM stdin;
1	Complete blood count	Blood cell count panel	350.00	12
2	Lipid profile	Blood lipid panel	700.00	24
3	HbA1c	Glycated haemoglobin test	550.00	24
4	Liver function test	Liver chemistry panel	800.00	24
5	Thyroid profile	Thyroid hormone panel	650.00	36
6	Vitamin D	Serum vitamin D test	1050.00	48
\.


--
-- Data for Name: medicines; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.medicines (id, name, category, description, price, stock, expiry_date, is_active) FROM stdin;
1	Paracetamol	Pain care	Tablet strip	24.00	120	2028-06-26	t
2	Cetirizine	Allergy care	Tablet strip	32.00	75	2028-02-07	t
4	Omeprazole	Digestive care	Capsule strip	48.00	57	2027-12-19	t
5	Azithromycin	Antibiotics	Tablet strip	115.00	8	2027-10-10	t
7	Saline nasal spray	Nasal care	30 ml spray bottle	85.00	23	2028-09-14	t
8	Vitamin D3	Supplements	Capsule strip	90.00	43	2028-11-13	t
9	Calcium carbonate	Supplements	Tablet strip	52.00	39	2028-04-07	t
10	Zinc tablets	Supplements	Tablet strip	38.00	0	2027-12-24	t
11	Lubricating eye drops	Eye care	10 ml bottle	105.00	9	2027-07-07	t
12	Antiseptic solution	First aid	100 ml bottle	72.00	62	2027-12-29	t
13	Calamine lotion	Skin care	60 ml bottle	79.00	27	2028-03-13	t
14	Iron tablets	Supplements	Tablet strip	64.00	51	2028-04-27	t
15	Emollient cream	Skin care	50 g tube	120.00	16	2027-11-09	t
16	Saline wound wash	First aid	100 ml bottle	45.00	5	2026-11-26	t
3	Vitamin C	Supplements	Chewable tablet strip	55.00	81	2028-05-07	t
6	Oral rehydration salts	Hydration	Single sachet	20.00	99	2028-02-27	t
\.


--
-- Data for Name: order_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_items (id, order_id, medicine_id, qty, price) FROM stdin;
1	1	3	1	55.00
2	1	6	1	20.00
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (id, patient_id, prescription_id, total_amount, status, created_at) FROM stdin;
1	1	1	75.00	DELIVERED	2026-12-04 18:49:34.413892+05:30
\.


--
-- Data for Name: patients; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.patients (id, user_id, age, gender, blood_group, address, allergies, emergency_contact) FROM stdin;
1	8	29	Female	O+	Indiranagar, Bengaluru	None reported	
2	9	38	Male	A+	Jayanagar, Bengaluru	None reported	
3	10	33	Female	B+	Whitefield, Bengaluru	None reported	
4	11	45	Male	AB+	Malleshwaram, Bengaluru	None reported	
5	12	62	Female	O-	Koramangala, Bengaluru	None reported	
\.


--
-- Data for Name: prescription_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prescription_items (id, prescription_id, medicine_id, dose, frequency, duration, quantity) FROM stdin;
1	1	3	Demo dose	Demo frequency	Demo duration	1
2	1	6	Demo dose	Demo frequency	Demo duration	1
3	2	3	Demo dose	Demo frequency	Demo duration	1
4	2	6	Demo dose	Demo frequency	Demo duration	1
5	3	3	Demo dose	Demo frequency	Demo duration	1
6	3	6	Demo dose	Demo frequency	Demo duration	1
\.


--
-- Data for Name: prescriptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prescriptions (id, appointment_id, doctor_id, patient_id, notes, created_at) FROM stdin;
1	5	1	1	Sample prescription for workflow demonstration.	2026-12-04 18:49:34.390599+05:30
2	6	2	3	Sample prescription for workflow demonstration.	2026-12-04 18:49:34.390599+05:30
3	8	4	4	Sample prescription for workflow demonstration.	2026-12-04 18:49:34.390599+05:30
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, name, email, password_hash, phone, address, role, is_active, token_version, created_at, updated_at) FROM stdin;
1	Anika Menon	admin@medicare.in	$2b$12$Cu3RwRylulA.0MP1azGTHeudbLKBYls6oRj5ltz8b8akiWLKPHbma	9000000001		ADMIN	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
2	Dr. Arjun Rao	dr.rao@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000002		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
3	Dr. Leena Shah	dr.shah@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000003		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
4	Dr. Asha Kapoor	dr.kapoor@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000004		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
5	Dr. Vikram Iyer	dr.iyer@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000005		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
6	Dr. Tara Sethi	dr.sethi@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000006		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
7	Dr. Dev Mehta	dr.mehta@medicare.in	$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq	9000000007		DOCTOR	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
13	Riya Nair	pharma@medicare.in	$2b$12$8EKMDAs85.rGaV00oHnpkOkOANHdeBQ1UD9IF/V6sw9WhdcODpYYe	9000000013		PHARMACIST	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
8	Priya Sharma	priya@medicare.in	$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S	9000000008	Indiranagar, Bengaluru	PATIENT	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
9	Rohan Patel	rohan@medicare.in	$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S	9000000009	Jayanagar, Bengaluru	PATIENT	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
10	Neha Singh	neha@medicare.in	$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S	9000000010	Whitefield, Bengaluru	PATIENT	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
11	Kiran Das	kiran@medicare.in	$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S	9000000011	Malleshwaram, Bengaluru	PATIENT	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
12	Maya Joshi	maya@medicare.in	$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S	9000000012	Koramangala, Bengaluru	PATIENT	t	0	2026-12-04 18:49:34.32658+05:30	2026-12-04 18:49:34.32658+05:30
\.


--
-- Name: appointments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.appointments_id_seq', 12, true);


--
-- Name: doctors_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.doctors_id_seq', 6, true);


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lab_bookings_id_seq', 2, true);


--
-- Name: lab_tests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lab_tests_id_seq', 6, true);


--
-- Name: medicines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.medicines_id_seq', 16, true);


--
-- Name: order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_items_id_seq', 2, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 1, true);


--
-- Name: patients_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patients_id_seq', 5, true);


--
-- Name: prescription_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prescription_items_id_seq', 6, true);


--
-- Name: prescriptions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prescriptions_id_seq', 3, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 13, true);


--
-- Name: appointments appointments_id_doctor_id_patient_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_id_doctor_id_patient_id_key UNIQUE (id, doctor_id, patient_id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_user_id_key UNIQUE (user_id);


--
-- Name: lab_bookings lab_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_pkey PRIMARY KEY (id);


--
-- Name: lab_tests lab_tests_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_name_key UNIQUE (name);


--
-- Name: lab_tests lab_tests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_pkey PRIMARY KEY (id);


--
-- Name: medicines medicines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medicines
    ADD CONSTRAINT medicines_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_order_id_medicine_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_medicine_id_key UNIQUE (order_id, medicine_id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


--
-- Name: patients patients_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_key UNIQUE (user_id);


--
-- Name: prescription_items prescription_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_pkey PRIMARY KEY (id);


--
-- Name: prescriptions prescriptions_appointment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_appointment_id_key UNIQUE (appointment_id);


--
-- Name: prescriptions prescriptions_id_patient_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_id_patient_id_key UNIQUE (id, patient_id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: appointments_calendar; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_calendar ON public.appointments USING btree (appointment_date, slot_time);


--
-- Name: appointments_doctor_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX appointments_doctor_slot ON public.appointments USING btree (doctor_id, appointment_date, slot_time) WHERE (status <> 'CANCELLED'::text);


--
-- Name: appointments_patient_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX appointments_patient_slot ON public.appointments USING btree (patient_id, appointment_date, slot_time) WHERE (status <> 'CANCELLED'::text);


--
-- Name: doctors_specialization; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX doctors_specialization ON public.doctors USING btree (lower(specialization));


--
-- Name: lab_bookings_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_bookings_patient ON public.lab_bookings USING btree (patient_id);


--
-- Name: orders_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_patient ON public.orders USING btree (patient_id);


--
-- Name: prescription_items_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX prescription_items_parent ON public.prescription_items USING btree (prescription_id);


--
-- Name: prescriptions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX prescriptions_patient ON public.prescriptions USING btree (patient_id);


--
-- Name: appointments appointments_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: appointments appointments_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: doctors doctors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: lab_bookings lab_bookings_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id);


--
-- Name: lab_bookings lab_bookings_lab_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_lab_test_id_fkey FOREIGN KEY (lab_test_id) REFERENCES public.lab_tests(id);


--
-- Name: lab_bookings lab_bookings_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: order_items order_items_medicine_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_medicine_id_fkey FOREIGN KEY (medicine_id) REFERENCES public.medicines(id);


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: orders orders_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: orders orders_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id);


--
-- Name: orders orders_prescription_id_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_prescription_id_patient_id_fkey FOREIGN KEY (prescription_id, patient_id) REFERENCES public.prescriptions(id, patient_id);


--
-- Name: patients patients_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: prescription_items prescription_items_medicine_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_medicine_id_fkey FOREIGN KEY (medicine_id) REFERENCES public.medicines(id);


--
-- Name: prescription_items prescription_items_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_appointment_id_doctor_id_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_appointment_id_doctor_id_patient_id_fkey FOREIGN KEY (appointment_id, doctor_id, patient_id) REFERENCES public.appointments(id, doctor_id, patient_id);


--
-- Name: prescriptions prescriptions_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id);


--
-- Name: prescriptions prescriptions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: prescriptions prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- PostgreSQL database dump complete
--

\unrestrict r07IIMjIHkHbXjjoz34aESoL8qnZB9bxBjnetyfkw27eDvyGGgQ9wfG9JtJ4gco

