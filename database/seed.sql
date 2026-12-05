-- Synthetic local evaluation records. Apply once to a fresh schema.
INSERT INTO users (name,email,password_hash,role,phone)
SELECT name, email,
       CASE role
         WHEN 'ADMIN' THEN '$2b$12$Cu3RwRylulA.0MP1azGTHeudbLKBYls6oRj5ltz8b8akiWLKPHbma'
         WHEN 'DOCTOR' THEN '$2b$12$3RFlREE7JCxcpuhb/mvPT.J.0ZvnXfeoSr4R4BcYWd7JPRZnAhizq'
         WHEN 'PATIENT' THEN '$2b$12$zODj2k5HgiwBnU3q6C9lWuAQ2vxPEsaf3g0Juy3mkSt2w.TN5En4S'
         ELSE '$2b$12$8EKMDAs85.rGaV00oHnpkOkOANHdeBQ1UD9IF/V6sw9WhdcODpYYe'
       END, role, phone
FROM (VALUES
 ('Anika Menon','admin@medicare.in','ADMIN','9000000001'),
 ('Dr. Arjun Rao','dr.rao@medicare.in','DOCTOR','9000000002'),
 ('Dr. Leena Shah','dr.shah@medicare.in','DOCTOR','9000000003'),
 ('Dr. Asha Kapoor','dr.kapoor@medicare.in','DOCTOR','9000000004'),
 ('Dr. Vikram Iyer','dr.iyer@medicare.in','DOCTOR','9000000005'),
 ('Dr. Tara Sethi','dr.sethi@medicare.in','DOCTOR','9000000006'),
 ('Dr. Dev Mehta','dr.mehta@medicare.in','DOCTOR','9000000007'),
 ('Priya Sharma','priya@medicare.in','PATIENT','9000000008'),
 ('Rohan Patel','rohan@medicare.in','PATIENT','9000000009'),
 ('Neha Singh','neha@medicare.in','PATIENT','9000000010'),
 ('Kiran Das','kiran@medicare.in','PATIENT','9000000011'),
 ('Maya Joshi','maya@medicare.in','PATIENT','9000000012'),
 ('Riya Nair','pharma@medicare.in','PHARMACIST','9000000013')
) AS v(name,email,role,phone);

INSERT INTO doctors (user_id,specialization,qualifications,experience_years,consultation_fee,rating,bio,symptoms,timings)
VALUES
 (2,'Cardiologist','MBBS, MD, DM Cardiology',16,950,4.9,'Dr. Rao sees adults for preventive heart care and cardiovascular follow-up.','heart chest palpitations blood pressure','{"start":"09:00","end":"17:00","slot_minutes":30,"weekly_off":[]}'),
 (3,'Dermatologist','MBBS, MD Dermatology',11,750,4.8,'Dr. Shah specialises in outpatient skin, hair and nail consultations.','skin rash acne itching hair','{"start":"10:00","end":"16:00","slot_minutes":30,"weekly_off":[0]}'),
 (4,'Pediatrician','MBBS, MD Pediatrics',14,700,4.9,'Dr. Kapoor supports children and their families through regular check-ups and follow-up visits.','child baby growth vaccination','{"start":"09:00","end":"16:00","slot_minutes":30,"weekly_off":[1]}'),
 (5,'Orthopedic','MBBS, MS Orthopedics',12,850,4.7,'Dr. Iyer sees patients for joint care, sports injuries and recovery reviews.','joint knee bone fracture back pain','{"start":"09:00","end":"15:00","slot_minutes":30,"weekly_off":[0]}'),
 (6,'General Physician','MBBS, MD Internal Medicine',9,500,4.8,'Dr. Sethi provides primary care and coordinates ongoing care for adults.','fever cough cold headache fatigue','{"start":"08:00","end":"17:00","slot_minutes":30,"weekly_off":[2]}'),
 (7,'Neurologist','MBBS, MD, DM Neurology',18,1100,4.9,'Dr. Mehta runs general neurology clinics and follow-up consultations.','migraine seizure numbness dizziness','{"start":"10:00","end":"18:00","slot_minutes":30,"weekly_off":[0]}');

INSERT INTO patients (user_id,age,blood_group,gender,address,allergies)
VALUES (8,29,'O+','Female','Indiranagar, Bengaluru','None reported'),
       (9,38,'A+','Male','Jayanagar, Bengaluru','None reported'),
       (10,33,'B+','Female','Whitefield, Bengaluru','None reported'),
       (11,45,'AB+','Male','Malleshwaram, Bengaluru','None reported'),
       (12,62,'O-','Female','Koramangala, Bengaluru','None reported');
UPDATE users u SET address = p.address FROM patients p WHERE p.user_id=u.id;

INSERT INTO medicines(name,category,description,price,stock,expiry_date)
SELECT name,category,description,price,stock,(now() AT TIME ZONE 'Asia/Kolkata')::date + days
FROM (VALUES
 ('Paracetamol','Pain care','Tablet strip',24,120,570),
 ('Cetirizine','Allergy care','Tablet strip',32,75,430),
 ('Vitamin C','Supplements','Chewable tablet strip',55,82,520),
 ('Omeprazole','Digestive care','Capsule strip',48,57,380),
 ('Azithromycin','Antibiotics','Tablet strip',115,8,310),
 ('Oral rehydration salts','Hydration','Single sachet',20,100,450),
 ('Saline nasal spray','Nasal care','30 ml spray bottle',85,23,650),
 ('Vitamin D3','Supplements','Capsule strip',90,43,710),
 ('Calcium carbonate','Supplements','Tablet strip',52,39,490),
 ('Zinc tablets','Supplements','Tablet strip',38,0,385),
 ('Lubricating eye drops','Eye care','10 ml bottle',105,9,215),
 ('Antiseptic solution','First aid','100 ml bottle',72,62,390),
 ('Calamine lotion','Skin care','60 ml bottle',79,27,465),
 ('Iron tablets','Supplements','Tablet strip',64,51,510),
 ('Emollient cream','Skin care','50 g tube',120,16,340),
 ('Saline wound wash','First aid','100 ml bottle',45,5,-8)
) AS v(name,category,description,price,stock,days);

-- Dates follow the restore day in the clinic's time zone. Move visits away from weekly off days.
WITH visit(patient_id,doctor_id,offset_days,slot,reason,status) AS (VALUES
 (1,1,-6,'10:00','Annual heart review','COMPLETED'),
 (1,5,-4,'11:00','Routine check-up','COMPLETED'),
 (3,2,-3,'14:00','Skin review','COMPLETED'),
 (4,4,-2,'10:30','Knee follow-up','COMPLETED'),
 (2,6,-1,'15:00','Follow-up consultation','NO_SHOW'),
 (5,5,-1,'09:00','Routine check-up','CANCELLED'),
 (1,1,0,'09:30','Review test results','CONFIRMED'),
 (2,1,0,'11:00','Cardiology follow-up','CONFIRMED'),
 (5,1,0,'14:30','Annual review','CONFIRMED'),
 (3,6,0,'12:00','Follow-up visit','CONFIRMED'),
 (1,1,2,'10:00','Routine follow-up','CONFIRMED'),
 (2,3,3,'11:30','Growth review','CONFIRMED')
), scheduled AS (
 SELECT v.*, d.consultation_fee, d.timings, (now() AT TIME ZONE 'Asia/Kolkata')::date + offset_days AS day
 FROM visit v JOIN doctors d ON d.id=v.doctor_id
)
INSERT INTO appointments(patient_id,doctor_id,appointment_date,slot_time,reason,status,consultation_fee)
SELECT patient_id,doctor_id,
       CASE WHEN (timings->'weekly_off') @> jsonb_build_array(extract(dow FROM day)::integer)
            THEN day + CASE WHEN offset_days < 0 THEN -1 ELSE 1 END ELSE day END,
       slot::time,reason,status,consultation_fee FROM scheduled;

INSERT INTO prescriptions(appointment_id,doctor_id,patient_id,notes)
SELECT id,doctor_id,patient_id,'Sample prescription for workflow demonstration.'
FROM appointments WHERE status='COMPLETED' ORDER BY id LIMIT 3;
-- Demo labels intentionally do not provide clinical dosing instructions.
INSERT INTO prescription_items(prescription_id,medicine_id,dose,frequency,duration,quantity)
SELECT id,medicine_id,'Demo dose','Demo frequency','Demo duration',1
FROM prescriptions CROSS JOIN (VALUES(3),(6)) AS sample(medicine_id);

INSERT INTO orders(patient_id,prescription_id,total_amount,status)
SELECT patient_id,id,75,'DELIVERED' FROM prescriptions ORDER BY id LIMIT 1;
INSERT INTO order_items(order_id,medicine_id,qty,price)
SELECT o.id,m.id,1,m.price FROM orders o CROSS JOIN medicines m WHERE m.id IN (3,6);
UPDATE medicines m SET stock=m.stock-s.qty
FROM (SELECT medicine_id,sum(qty)::int AS qty FROM order_items GROUP BY medicine_id) s
WHERE m.id=s.medicine_id;

INSERT INTO lab_tests(name,description,price,turnaround_hours) VALUES
 ('Complete blood count','Blood cell count panel',350,12),
 ('Lipid profile','Blood lipid panel',700,24),
 ('HbA1c','Glycated haemoglobin test',550,24),
 ('Liver function test','Liver chemistry panel',800,24),
 ('Thyroid profile','Thyroid hormone panel',650,36),
 ('Vitamin D','Serum vitamin D test',1050,48);
INSERT INTO lab_bookings(patient_id,lab_test_id,booking_date,status)
VALUES (1,1,(now() AT TIME ZONE 'Asia/Kolkata')::date-3,'REPORT_READY'),
       (2,2,(now() AT TIME ZONE 'Asia/Kolkata')::date,'SAMPLE_COLLECTED');
