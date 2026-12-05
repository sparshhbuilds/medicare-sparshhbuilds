import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";

test("Four-role hospital workflow and transaction boundaries", async (t) => {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.DATABASE_URL;
  process.env.PORT = "0";
  const { server } = await import("./server.js");
  if (!server.listening) await once(server, "listening");
  const { db } = await import("./db.js");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  });
  const url = "http://127.0.0.1:" + server.address().port + "/api";
  async function call(path, method = "GET", token, body, status = 200) {
    const response = await fetch(url + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body && JSON.stringify(body),
    });
    const result = response.headers
      .get("content-type")
      ?.includes("application/pdf")
      ? await response.text()
      : await response.json();
    assert.equal(
      response.status,
      status,
      method + " " + path + " " + JSON.stringify(result).slice(0, 300),
    );
    return result;
  }
  const login = async (email, password) =>
    (await call("/login", "POST", null, { email, password })).token;
  const patient = await login("priya@medicare.in", "patient123"),
    doctor = await login("dr.rao@medicare.in", "doctor123"),
    admin = await login("admin@medicare.in", "admin123"),
    pharma = await login("pharma@medicare.in", "pharma123");
  const other = (
    await call(
      "/register",
      "POST",
      null,
      {
        email: "test@example.test",
        name: "Test Patient",
        phone: "9000000030",
        password: "testing123",
        role: "ADMIN",
      },
      201,
    )
  ).token;
  await call("/dashboard", "GET", null, null, 401);
  await call("/users", "GET", other, null, 403);
  assert.equal(
    (await call("/doctors?q=fever", "GET", patient)).items[0].specialization,
    "General Physician",
  );
  const { today } = await import("./common.js");
  const rao = (await call("/doctors?q=rao", "GET", patient)).items[0];
  assert.ok(rao.next_slot);
  const specialties = await call(
    "/specializations?q=CaRd&limit=1",
    "GET",
    patient,
  );
  assert.equal(specialties.items[0].specialization, rao.specialization);
  const secondDoctor = (await call("/doctors?q=shah", "GET", patient)).items[0];
  let closedDay = 1;
  while (
    !secondDoctor.timings.weekly_off.includes(
      new Date(today(closedDay)).getUTCDay(),
    )
  )
    closedDay++;
  const closedSlots = await call(
    "/doctors/" + secondDoctor.id + "/slots?date=" + today(closedDay),
    "GET",
    patient,
  );
  assert.deepEqual(closedSlots.slots, []);
  await call(
    "/appointments",
    "POST",
    patient,
    {
      doctor_id: secondDoctor.id,
      appointment_date: today(closedDay),
      slot_time: "10:00",
      reason: "Closed clinic",
    },
    400,
  );
  const registration = {
    name: "Duplicate",
    email: "PRIYA@medicare.in",
    phone: "9000000030",
    password: "testing123",
  };
  await call("/register", "POST", null, registration, 409);
  await call(
    "/register",
    "POST",
    null,
    { ...registration, email: "invalidphone@example.test", phone: "123" },
    400,
  );
  const day = today(1),
    slots = (
      await call("/doctors/" + rao.id + "/slots?date=" + day, "GET", patient)
    ).slots;
  const booking = {
    doctor_id: rao.id,
    appointment_date: day,
    slot_time: slots.find((s) => s.available).time,
    reason: "Review",
  };
  const race = await Promise.all(
    [patient, other].map((token) =>
      fetch(url + "/appointments", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(booking),
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const booked = await race.find((r) => r.status === 201).json();
  const owner = race[0].status === 201 ? patient : other;
  const offsetDoctor = await call("/users","POST",admin,{
    name:"Offset Clinic", role:"DOCTOR", email:"offset@example.test", phone:"9000000041",
    password:"testing123",specialization:"Evaluation",consultation_fee:500,
    timings:{start:"09:15",end:"17:15",weekly_off:[],slot_minutes:30}
  },201);
  await call("/appointments","POST",owner,{
    ...booking, doctor_id:offsetDoctor.profile_id, slot_time:"09:15"
  },409);
  await call(
    "/appointments/" + booked.id,
    "PATCH",
    owner === patient ? other : patient,
    { status: "CANCELLED" },
    404,
  );
  await call("/appointments/" + booked.id, "PATCH", owner, {
    appointment_date: day,
    slot_time: slots.filter((s) => s.available)[1].time,
  });
  await call("/appointments/" + booked.id, "PATCH", owner, {
    status: "CANCELLED",
  });
  await call(
    "/appointments",
    "POST",
    patient,
    { ...booking, appointment_date: today(-2) },
    400,
  );
  const visit = (
    await call("/appointments?period=today", "GET", doctor)
  ).items.find((a) => a.patient_name === "Priya Sharma");
  await call("/appointments/" + visit.id, "PATCH", doctor, {
    status: "COMPLETED",
  });
  await call(
    "/appointments/" + visit.id,
    "PATCH",
    patient,
    { status: "CANCELLED" },
    409,
  );
  const meds = (await call("/medicines?limit=100", "GET", patient)).items;
  const med = meds.find((m) => m.name === "Vitamin C"),
    empty = meds.find((m) => m.stock === 0);
  const rx = await call(
    "/prescriptions",
    "POST",
    doctor,
    {
      appointment_id: visit.id,
      items: [
        {
          medicine_id: med.id,
          dose: "Demo",
          frequency: "Demo",
          duration: "Demo",
          quantity: 2,
        },
      ],
    },
    201,
  );
  assert.ok(
    (await call("/prescriptions", "GET", patient)).items.some(
      (r) => r.id === rx.id,
    ),
  );
  assert.equal((await call("/prescriptions", "GET", other)).total, 0);
  await call(
    "/orders",
    "POST",
    other,
    { prescription_id: rx.id, items: [{ medicine_id: med.id, qty: 1 }] },
    404,
  );
  await call(
    "/orders",
    "POST",
    patient,
    {
      items: [
        { medicine_id: med.id, qty: 1 },
        { medicine_id: empty.id, qty: 1 },
      ],
    },
    400,
  );
  const dashboardBefore = await call("/dashboard", "GET", patient);
  const activeCount = (d) =>
    d.metrics.find((m) => m.label === "Active prescriptions").value;
  assert.ok(
    dashboardBefore.appointments.every(
      (a) =>
        Date.parse(a.appointment_date + "T" + a.slot_time + "+05:30") <=
        Date.now(),
    ),
  );
  const order = await call(
    "/orders",
    "POST",
    patient,
    { prescription_id: rx.id, items: [{ medicine_id: med.id, qty: 2 }] },
    201,
  );
  assert.equal(Number(order.total_amount), 2 * Number(med.price));
  assert.equal(
    activeCount(await call("/dashboard", "GET", patient)),
    activeCount(dashboardBefore) - 1,
  );
  assert.equal(
    (await call("/medicines?q=Vitamin%20C", "GET", pharma)).items[0].stock,
    med.stock - 2,
  );
  await call("/orders/" + order.id, "PATCH", pharma, { status: "DELIVERED" });
  const test = (await call("/lab-tests", "GET", patient)).items[0];
  const lab = await call(
    "/labs",
    "POST",
    patient,
    { lab_test_id: test.id, booking_date: day },
    201,
  );
  await call("/labs/" + lab.id + "/report", "GET", patient, null, 409);
  await call("/labs/" + lab.id, "PATCH", admin, { status: "SAMPLE_COLLECTED" });
  await call("/labs/" + lab.id, "PATCH", admin, { status: "REPORT_READY" });
  assert.ok(
    (await call("/labs/" + lab.id + "/report", "GET", patient)).startsWith(
      "%PDF",
    ),
  );
  await call("/labs/" + lab.id + "/report", "GET", other, null, 404);
  const stats = await call("/dashboard", "GET", admin);
  assert.equal(stats.trend.length, 7);
  assert.ok(stats.departments.length >= 5);
  for (const token of [patient, doctor, pharma])
    assert.equal((await call("/dashboard", "GET", token)).metrics.length, 4);
  const clinic = await call("/me", "GET", doctor);
  await call("/me", "PATCH", doctor, { timings: clinic.timings });
  await call(
    "/me",
    "PATCH",
    doctor,
    {
      timings: { ...clinic.timings, start: "13:00", end: "17:00" },
    },
    409,
  );
  const expired = meds.find((m) => m.expiry_date < today());
  await call(
    "/orders",
    "POST",
    patient,
    {
      items: [{ medicine_id: expired.id, qty: 1 }],
    },
    400,
  );
  await call("/users/" + clinic.id, "PATCH", admin, { is_active: false });
  assert.equal((await call("/doctors?q=rao", "GET", patient)).total, 0);
  await call("/appointments", "POST", patient, booking, 404);
  await call("/me", "GET", doctor, null, 401);
  await call("/me/password", "PUT", other, {
    current_password: "testing123",
    new_password: "changed123",
  });
  await call("/me", "GET", other, null, 401);
});
