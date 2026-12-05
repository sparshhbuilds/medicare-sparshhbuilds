import { one } from "./db.js";
import { roles, id, date, today, fail, page } from "./common.js";

function reportPdf(lines) {
  const safe = (s) =>
    String(s)
      .replace(/[^ -~]/g, "?")
      .replace(/[()\\]/g, "\\$&");
  const stream =
    "BT /F1 14 Tf 48 770 Td 23 TL " +
    lines.map((s) => "(" + safe(s) + ") Tj T*").join("\n") +
    " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  const start = pdf.length;
  pdf +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
      .join("") +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF";
  return Buffer.from(pdf, "ascii");
}
const select = `SELECT b.*,t.name test_name,t.price,t.turnaround_hours,u.name patient_name FROM lab_bookings b
JOIN lab_tests t ON t.id=b.lab_test_id JOIN patients p ON p.id=b.patient_id JOIN users u ON u.id=p.user_id LEFT JOIN appointments a ON a.id=b.appointment_id WHERE `;
const scope = (u) =>
  u.role === "PATIENT"
    ? "b.patient_id=" + id(u.profile_id)
    : u.role === "DOCTOR"
      ? "a.doctor_id=" + id(u.profile_id)
      : "true";
export function labs(api) {
  const access = roles("PATIENT", "ADMIN", "DOCTOR");
  api.get("/lab-tests", access, (req, res) =>
    page(
      req,
      res,
      "SELECT * FROM lab_tests",
      [],
      ["name", "description"],
      "name",
    ),
  );
  api.get("/labs", access, (req, res) =>
    page(
      req,
      res,
      select + scope(req.user),
      [],
      ["test_name", "patient_name", "status"],
      "id DESC",
    ),
  );
  api.post("/labs", access, async (req, res) => {
    const b = req.body,
      u = req.user,
      day = date(b.booking_date);
    if (day < today()) fail(400, "Choose today or a future date");
    let patient = u.profile_id,
      visit = null;
    if (u.role === "DOCTOR") {
      visit = id(b.appointment_id);
      const a = await one(
        "SELECT patient_id FROM appointments WHERE id=$1 AND doctor_id=$2 AND status IN ('CONFIRMED','COMPLETED')",
        [visit, u.profile_id],
      );
      if (!a) fail(404, "Visit not found");
      patient = a.patient_id;
    } else if (u.role === "ADMIN") patient = id(b.patient_id);
    res
      .status(201)
      .json(
        await one(
          "INSERT INTO lab_bookings(patient_id,lab_test_id,appointment_id,booking_date) VALUES($1,$2,$3,$4) RETURNING *",
          [patient, id(b.lab_test_id), visit, day],
        ),
      );
  });
  api.patch("/labs/:id", roles("ADMIN"), async (req, res) => {
    const status = req.body.status,
      previous = {
        SAMPLE_COLLECTED: "BOOKED",
        REPORT_READY: "SAMPLE_COLLECTED",
      }[status];
    if (!previous) fail(400, "Invalid lab status");
    const result = await one(
      "UPDATE lab_bookings SET status=$2 WHERE id=$1 AND status=$3 RETURNING *",
      [id(req.params.id), status, previous],
    );
    if (!result) fail(409, "Refresh and check the current lab status");
    res.json(result);
  });
  api.get("/labs/:id/report", access, async (req, res) => {
    const b = await one(select + scope(req.user) + " AND b.id=$1", [
      id(req.params.id),
    ]);
    if (!b) fail(404, "Lab booking not found");
    if (b.status !== "REPORT_READY")
      fail(409, "Report is still being prepared");
    res
      .attachment("medicare-lab-" + b.id + ".pdf")
      .type("application/pdf")
      .send(
        reportPdf([
          "MediCare | Laboratory",
          "Sample report #" + b.id,
          "Patient: " + b.patient_name,
          "Test: " + b.test_name,
          "Booking date: " + b.booking_date,
          "Status: Report ready",
          "",
          "Evaluation copy. No clinical results.",
        ]),
      );
  });
}
