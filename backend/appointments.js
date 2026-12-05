import { one, rows, tx } from "./db.js";
import {
  roles,
  id,
  date,
  number,
  string,
  today,
  fail,
  page,
  scoped,
  appointmentSelect,
  checkedItems,
} from "./common.js";

const doctorFields =
  "SELECT d.*,u.name FROM doctors d JOIN users u ON u.id=d.user_id";
const active = "u.is_active AND d.is_available";
// Compute the first free interval using the same fixed-length schedule as the booking form.
const nextSlot = `SELECT min(slot) next_slot FROM generate_series(0,13) day_offset
CROSS JOIN LATERAL generate_series((current_date+day_offset)+(d.timings->>'start')::time,
(current_date+day_offset)+(d.timings->>'end')::time - make_interval(mins=>(d.timings->>'slot_minutes')::int),
make_interval(mins=>(d.timings->>'slot_minutes')::int)) slot
WHERE slot>localtimestamp AND NOT (d.timings->'weekly_off' @> jsonb_build_array(extract(dow from slot)::int))
AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.doctor_id=d.id AND a.appointment_date=slot::date AND a.slot_time=slot::time AND status<>'CANCELLED')`;
const timeMinutes = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
async function slots(doctor, day, client, ignore = 0) {
  if (
    day < today() ||
    doctor.timings.weekly_off.includes(new Date(day + "T00:00:00Z").getUTCDay())
  )
    return [];
  const booked = await rows(
    "SELECT to_char(slot_time,'HH24:MI') t FROM appointments WHERE doctor_id=$1 AND appointment_date=$2 AND status<>'CANCELLED' AND id<>$3",
    [doctor.id, day, ignore],
    client,
  );
  const { start, end, slot_minutes: step } = doctor.timings;
  const result = [];
  for (let n = timeMinutes(start); n + step <= timeMinutes(end); n += step) {
    const time =
      String(Math.floor(n / 60)).padStart(2, "0") +
      ":" +
      String(n % 60).padStart(2, "0");
    result.push({
      time,
      available:
        Date.parse(day + "T" + time + ":00+05:30") > Date.now() &&
        !booked.some((s) => s.t === time),
    });
  }
  return result;
}
async function schedule(client, doctorId, patient, b, ignore = 0) {
  const d = await one(
    doctorFields + " WHERE d.id=$1 AND " + active + " FOR UPDATE OF d,u",
    [doctorId],
    client,
  );
  if (!d) fail(404, "Doctor is unavailable");
  const day = date(b.appointment_date);
  const time = String(b.slot_time).replace(/^(\d\d:\d\d):00$/, "$1");
  const slot = (await slots(d, day, client, ignore)).find(
    (s) => s.time === time,
  );
  if (!slot || Date.parse(day + "T" + time + ":00+05:30") <= Date.now())
    fail(400, "Choose a future slot during clinic hours");
  if (!slot.available) fail(409, "Slot already booked");
  const availablePatient = await one(
    "SELECT p.id FROM patients p JOIN users u ON u.id=p.user_id WHERE p.id=$1 AND u.is_active FOR UPDATE OF p",
    [patient], client
  );
  if (!availablePatient) fail(400, "Patient unavailable");
  const overlap = await one(
    `SELECT 1 FROM appointments a JOIN doctors other ON other.id=a.doctor_id
     WHERE a.patient_id=$1 AND a.appointment_date=$2 AND a.id<>$3 AND a.status='CONFIRMED'
     AND a.slot_time < $4::time + make_interval(mins=>$5)
     AND a.slot_time + make_interval(mins=>(other.timings->>'slot_minutes')::int) > $4::time LIMIT 1`,
    [patient,day,ignore,time,d.timings.slot_minutes],client
  );
  if (overlap) fail(409, "This visit overlaps another appointment for the patient");
  return [day, time, d.consultation_fee];
}
export function appointments(api) {
  const browse = roles("ADMIN", "PATIENT");
  api.get("/specializations", browse, (req, res) =>
    page(
      req,
      res,
      "SELECT DISTINCT d.specialization FROM doctors d JOIN users u ON u.id=d.user_id WHERE " +
        active,
      [],
      ["specialization"],
      "specialization",
    ),
  );
  api.get("/doctors", browse, (req, res) => {
    const q = req.query,
      args = [],
      clauses = [active];
    function where(col, op, value) {
      args.push(value);
      clauses.push(col + op + "$" + args.length);
    }
    if (q.specialization)
      where(
        "lower(d.specialization)",
        "=",
        "" + String(q.specialization).toLowerCase(),
      );
    for (const [key, col, op] of [
      ["min_experience", "experience_years", ">="],
      ["min_rating", "rating", ">="],
      ["min_fee", "consultation_fee", ">="],
      ["max_fee", "consultation_fee", "<="],
    ])
      if (q[key]) where("d." + col, op, number(q[key], key));
    const availability = ["today", "tomorrow"].includes(q.availability);
    const next =
      nextSlot +
      (availability
        ? " AND slot::date=current_date+" +
          (q.availability === "tomorrow" ? 1 : 0)
        : "");
    const sql =
      `SELECT d.*,u.name,to_char(n.next_slot,'YYYY-MM-DD"T"HH24:MI') next_slot FROM doctors d JOIN users u ON u.id=d.user_id CROSS JOIN LATERAL (${next}) n WHERE ${clauses.join(" AND ")}` +
      (availability ? " AND n.next_slot IS NOT NULL" : "");
    return page(
      req,
      res,
      sql,
      args,
      ["name", "specialization", "symptoms"],
      { fee: "consultation_fee ASC", experience: "experience_years DESC" }[
        q.sort
      ] ?? "rating DESC, id",
    );
  });
  api.get("/doctors/:id", browse, async (req, res) => {
    const d = await one(doctorFields + " WHERE d.id=$1 AND " + active, [
      id(req.params.id),
    ]);
    if (!d) fail(404, "Doctor not found");
    res.json(d);
  });
  api.get("/doctors/:id/slots", browse, async (req, res) => {
    const d = await one(doctorFields + " WHERE d.id=$1 AND " + active, [
      id(req.params.id),
    ]);
    if (!d) fail(404, "Doctor unavailable");
    res.json({ slots: await slots(d, date(req.query.date)) });
  });
  api.get("/appointments", roles("PATIENT", "DOCTOR", "ADMIN"), (req, res) => {
    const filters = {
      today: "a.appointment_date=current_date",
      upcoming:
        "a.appointment_date+a.slot_time>=localtimestamp AND a.status='CONFIRMED'",
      past: "a.appointment_date+a.slot_time<localtimestamp",
    };
    const period = filters[req.query.period];
    return page(
      req,
      res,
      appointmentSelect +
        " WHERE " +
        scoped(req.user, "a") +
        (period ? " AND " + period : ""),
      [],
      ["doctor_name", "patient_name", "reason", "status", "id"],
      req.query.period === "today" || req.query.period === "upcoming"
        ? "appointment_date,slot_time"
        : "appointment_date DESC,slot_time DESC",
    );
  });
  api.post("/appointments", browse, async (req, res) => {
    const b = req.body,
      patient =
        req.user.role === "PATIENT" ? req.user.profile_id : id(b.patient_id);
    const result = await tx(async (c) => {
      const doctor = id(b.doctor_id),
        [day, time, fee] = await schedule(c, doctor, patient, b);
      return one(
        "INSERT INTO appointments(patient_id,doctor_id,appointment_date,slot_time,consultation_fee,reason) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
        [patient, doctor, day, time, fee, string(b.reason, "reason for visit")],
        c,
      );
    });
    res.status(201).json(result);
  });
  api.patch(
    "/appointments/:id",
    roles("PATIENT", "ADMIN", "DOCTOR"),
    async (req, res) => {
      const b = req.body;
      res.json(
        await tx(async (c) => {
          const a = await one(
            "SELECT * FROM appointments a WHERE a.id=$1 AND " +
              scoped(req.user, "a") +
              " FOR UPDATE",
            [id(req.params.id)],
            c,
          );
          if (!a) fail(404, "Appointment not found");
          if (a.status !== "CONFIRMED")
            fail(409, "Only confirmed appointments can be changed");
          if (b.status) {
            if (
              (b.status === "CANCELLED" && req.user.role === "DOCTOR") ||
              (["COMPLETED", "NO_SHOW"].includes(b.status) &&
                req.user.role === "PATIENT")
            )
              fail(403, "Access restricted for this role");
            if (!["COMPLETED", "NO_SHOW", "CANCELLED"].includes(b.status))
              fail(400, "Invalid appointment status");
            if (
              b.status !== "CANCELLED" &&
              String(a.appointment_date) > today()
            )
              fail(400, "This visit is scheduled for a future day");
            return one(
              "UPDATE appointments SET status=$2 WHERE id=$1 RETURNING *",
              [a.id, b.status],
              c,
            );
          }
          if (req.user.role === "DOCTOR")
            fail(403, "Only patients and administrators may reschedule");
          const [day, time] = await schedule(c, a.doctor_id, a.patient_id, b, a.id);
          return one(
            "UPDATE appointments SET appointment_date=$2,slot_time=$3 WHERE id=$1 RETURNING *",
            [a.id, day, time],
            c,
          );
        }),
      );
    },
  );
  api.get("/prescriptions", (req, res) =>
    page(
      req,
      res,
      `SELECT r.*,u.name doctor_name,v.name patient_name,a.appointment_date,a.reason,
    (SELECT json_agg(json_build_object('medicine_id',m.id,'name',m.name,'dose',i.dose,'frequency',i.frequency,'duration',i.duration,'quantity',i.quantity,'price',m.price,'stock',m.stock) ORDER BY i.id)
    FROM prescription_items i JOIN medicines m ON m.id=i.medicine_id WHERE i.prescription_id=r.id) items
    FROM prescriptions r JOIN doctors d ON d.id=r.doctor_id JOIN users u ON u.id=d.user_id JOIN patients p ON p.id=r.patient_id JOIN users v ON v.id=p.user_id JOIN appointments a ON a.id=r.appointment_id WHERE ` +
        scoped(req.user, "r") +
        (req.query.appointment_id ? " AND r.appointment_id=$1" : ""),
      req.query.appointment_id ? [id(req.query.appointment_id)] : [],
      ["doctor_name", "patient_name", "notes", "id"],
      "id DESC",
    ),
  );
  api.post("/prescriptions", roles("DOCTOR", "ADMIN"), async (req, res) => {
    const b = req.body;
    res.status(201).json(
      await tx(async (c) => {
        const a = await one(
          "SELECT * FROM appointments a WHERE id=$1 AND " +
            scoped(req.user, "a") +
            " FOR UPDATE",
          [id(b.appointment_id)],
          c,
        );
        if (!a) fail(404, "Visit not found");
        if (a.status !== "COMPLETED")
          fail(409, "Complete the visit before writing a prescription");
        const r = await one(
          "INSERT INTO prescriptions(appointment_id,doctor_id,patient_id,notes) VALUES($1,$2,$3,$4) ON CONFLICT(appointment_id) DO UPDATE SET notes=excluded.notes RETURNING *",
          [
            a.id,
            a.doctor_id,
            a.patient_id,
            String(b.notes ?? "").slice(0, 4000),
          ],
          c,
        );
        await c.query(
          "DELETE FROM prescription_items WHERE prescription_id=$1",
          [r.id],
        );
        for (const item of checkedItems(b.items)) {
          if (
            !(await one(
              "SELECT 1 FROM medicines WHERE id=$1 AND is_active",
              [id(item.medicine_id)],
              c,
            ))
          )
            fail(400, "Medicine unavailable");
          await c.query(
            "INSERT INTO prescription_items(prescription_id,medicine_id,dose,frequency,duration,quantity) VALUES($1,$2,$3,$4,$5,$6)",
            [
              r.id,
              id(item.medicine_id),
              string(item.dose, "dose"),
              string(item.frequency, "frequency"),
              string(item.duration, "duration"),
              number(item.quantity, "quantity", 1, 10000, true),
            ],
          );
        }
        return r;
      }),
    );
  });
}
