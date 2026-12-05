import { one, rows } from "./db.js";
import { appointmentSelect, scoped } from "./common.js";

export function dashboard(api) {
  api.get("/dashboard", async (req, res) => {
    const u = req.user,
      role = u.role,
      metrics = [];
    const metric = async (label, query, params = []) =>
      metrics.push({ label, value: Number((await one(query, params)).v) });
    let trend = [],
      departments = [],
      appointments = [],
      low_stock = [],
      registrations = [],
      next_appointment = null;
    const scope = scoped(u, "a");
    if (role !== "PHARMACIST") {
      appointments = await rows(
        appointmentSelect +
          " WHERE " +
          scope +
          (role === "DOCTOR"
            ? " AND a.appointment_date=current_date ORDER BY a.slot_time"
            : (role === "PATIENT"
                ? " AND a.appointment_date+a.slot_time<=localtimestamp"
                : "") + " ORDER BY a.appointment_date DESC,a.slot_time DESC") +
          " LIMIT 10",
      );
    }
    if (role === "PATIENT") {
      const params = [u.profile_id];
      next_appointment =
        (await one(
          appointmentSelect +
            " WHERE " +
            scope +
            " AND a.status='CONFIRMED' AND a.appointment_date+a.slot_time>localtimestamp ORDER BY a.appointment_date,a.slot_time LIMIT 1",
        )) ?? null;
      await metric(
        "Upcoming appointments",
        "SELECT count(*) v FROM appointments WHERE patient_id=$1 AND status='CONFIRMED' AND appointment_date+slot_time>localtimestamp",
        params,
      );
      await metric(
        "Active prescriptions",
        `SELECT count(*) v FROM prescriptions r WHERE patient_id=$1 AND NOT EXISTS
          (SELECT 1 FROM orders o WHERE o.prescription_id=r.id AND o.status<>'CANCELLED')`,
        params,
      );
      await metric(
        "Lab reports ready",
        "SELECT count(*) v FROM lab_bookings WHERE patient_id=$1 AND status='REPORT_READY'",
        params,
      );
      await metric(
        "Medicine spend this month",
        "SELECT coalesce(sum(total_amount),0) v FROM orders WHERE patient_id=$1 AND status<>'CANCELLED' AND created_at>=date_trunc('month',now())",
        params,
      );
    }
    if (role === "DOCTOR") {
      for (const [label, condition] of [
        ["Today's queue", "appointment_date=current_date"],
        [
          "Awaiting visit",
          "status='CONFIRMED' AND appointment_date=current_date",
        ],
        [
          "Completed today",
          "status='COMPLETED' AND appointment_date=current_date",
        ],
      ])
        await metric(
          label,
          "SELECT count(*) v FROM appointments WHERE doctor_id=$1 AND " +
            condition,
          [u.profile_id],
        );
      await metric(
        "Prescriptions",
        "SELECT count(*) v FROM prescriptions WHERE doctor_id=$1",
        [u.profile_id],
      );
    }
    if (role === "PHARMACIST" || role === "ADMIN") {
      low_stock = await rows(
        "SELECT * FROM medicines WHERE is_active AND (stock<10 OR expiry_date<current_date) ORDER BY stock,name LIMIT 20",
      );
    }
    if (role === "PHARMACIST") {
      await metric(
        "Active medicines",
        "SELECT count(*) v FROM medicines WHERE is_active",
      );
      await metric(
        "Low stock",
        "SELECT count(*) v FROM medicines WHERE is_active AND stock<10",
      );
      await metric(
        "Pending orders",
        "SELECT count(*) v FROM orders WHERE status='PENDING'",
      );
      await metric(
        "Delivered orders",
        "SELECT count(*) v FROM orders WHERE status='DELIVERED'",
      );
    }
    if (role === "ADMIN") {
      await metric("Total patients", "SELECT count(*) v FROM patients");
      await metric("Doctors", "SELECT count(*) v FROM doctors");
      await metric(
        "Today's appointments",
        "SELECT count(*) v FROM appointments WHERE appointment_date=current_date",
      );
      await metric(
        "Revenue",
        `SELECT (SELECT coalesce(sum(consultation_fee),0) FROM appointments WHERE status='COMPLETED')+(SELECT coalesce(sum(total_amount),0) FROM orders WHERE status<>'CANCELLED') v`,
      );
      trend = await rows(
        `SELECT to_char(current_date-days,'Dy') label,count(a.id)::int value FROM generate_series(0,6) days LEFT JOIN appointments a ON a.appointment_date=current_date-days GROUP BY days ORDER BY days DESC`,
      );
      departments = await rows(
        "SELECT d.specialization label,count(DISTINCT a.patient_id)::int value FROM doctors d LEFT JOIN appointments a ON a.doctor_id=d.id GROUP BY d.specialization ORDER BY value DESC,label",
      );
      registrations = await rows(
        "SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC,id DESC LIMIT 6",
      );
    }
    const notificationLabels = {
      PATIENT: ["Lab reports ready"],
      DOCTOR: ["Awaiting visit"],
      PHARMACIST: ["Pending orders", "Low stock"],
      ADMIN: ["Today's appointments"],
    };
    const updates = metrics.filter((m) =>
      notificationLabels[role].includes(m.label),
    );
    res.json({
      updates,
      metrics,
      trend,
      departments,
      appointments,
      low_stock,
      registrations,
      next_appointment,
    });
  });
}
