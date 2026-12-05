import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { one, rows, tx } from "./db.js";
import { fail, string, number, roles, page, id } from "./common.js";

const secret = process.env.JWT_SECRET || randomBytes(48).toString("hex");
const accountSelect = `SELECT u.id,u.name,u.email,u.phone,u.address,u.role,u.is_active,u.created_at,u.token_version,
coalesce(d.id,p.id) profile_id,d.specialization,d.qualifications,d.experience_years,d.consultation_fee,d.rating,d.bio,d.timings,d.is_available,
p.age,p.gender,p.blood_group,p.allergies,p.emergency_contact FROM users u LEFT JOIN doctors d ON u.id=d.user_id LEFT JOIN patients p ON u.id=p.user_id`;
const account = (userId, client) =>
  one(accountSelect + " WHERE u.id=$1", [userId], client);
function grant(user) {
  return {
    token: jwt.sign(
      {
        id: user.id,
        role: user.role,
        email: user.email,
        v: user.token_version,
      },
      secret,
      { expiresIn: "8h", algorithm: "HS256" },
    ),
    user,
  };
}
function email(value) {
  const v = string(value, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    fail(400, "Enter a valid email address");
  return v;
}
function password(value) {
  if (
    typeof value !== "string" ||
    value.length < 6 ||
    Buffer.byteLength(value) > 72
  )
    fail(400, "Password must be at least 6 characters and at most 72 bytes");
  return value;
}
function phone(value) {
  if (!/^\d{10}$/.test(String(value)))
    fail(400, "Enter a 10-digit phone number");
  return String(value);
}
function timings(t) {
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (
    !t ||
    !clock.test(t.start) ||
    !clock.test(t.end) ||
    t.start >= t.end ||
    !Array.isArray(t.weekly_off) ||
    t.weekly_off.length > 6
  )
    fail(400, "Enter valid clinic hours and weekly days off");
  return JSON.stringify({
    start: t.start,
    end: t.end,
    slot_minutes: number(t.slot_minutes, "slot length", 5, 240, true),
    weekly_off: t.weekly_off.map((v) => number(v, "weekday", 0, 6, true)),
  });
}
async function change(client, table, key, keyValue, values) {
  const fields = Object.entries(values).filter(([, v]) => v !== undefined);
  if (fields.length)
    await client.query(
      "UPDATE " +
        table +
        " SET " +
        fields.map(([k], i) => k + "=$" + (i + 2)).join(",") +
        " WHERE " +
        key +
        "=$1",
      [keyValue, ...fields.map(([, v]) => v)],
    );
}
async function profile(client, user, b, admin) {
  const textField = (k) =>
    b[k] === undefined
      ? undefined
      : String(b[k] ?? "")
          .trim()
          .slice(0, 2000);
  const numeric = (k, min, max, int = false) =>
    b[k] === undefined ? undefined : number(b[k], k, min, max, int);
  for (const k of ["is_active", "is_available"])
    if (b[k] !== undefined && typeof b[k] !== "boolean")
      fail(400, "Invalid account status");
  await change(client, "users", "id", user.id, {
    name: b.name === undefined ? undefined : string(b.name, "name", 100),
    phone: b.phone === undefined ? undefined : phone(b.phone),
    address: textField("address"),
    updated_at: new Date(),
    email: admin && b.email ? email(b.email) : undefined,
    is_active: admin ? b.is_active : undefined,
  });
  if (user.role === "DOCTOR") {
    const schedule = b.timings === undefined ? undefined : timings(b.timings);
    if (schedule) {
      const doctor = await one(
        "SELECT id,timings FROM doctors WHERE user_id=$1 FOR UPDATE",
        [user.id],
        client,
      );
      const conflict = await one(
        `SELECT 1 FROM appointments WHERE doctor_id=$1 AND status='CONFIRMED' AND appointment_date+slot_time>localtimestamp
        AND (($2::jsonb->>'slot_minutes')::int<>$3 OR ($2::jsonb->'weekly_off') @> jsonb_build_array(extract(dow from appointment_date)::int)
        OR slot_time<($2::jsonb->>'start')::time
        OR slot_time+make_interval(mins=>($2::jsonb->>'slot_minutes')::int)>($2::jsonb->>'end')::time
        OR mod(extract(epoch from slot_time-($2::jsonb->>'start')::time)::int,60*($2::jsonb->>'slot_minutes')::int)<>0) LIMIT 1`,
        [doctor.id, schedule, doctor.timings.slot_minutes],
        client,
      );
      if (conflict)
        fail(409, "These clinic hours conflict with an upcoming visit");
    }
    await change(client, "doctors", "user_id", user.id, {
      specialization:
        b.specialization === undefined
          ? undefined
          : string(b.specialization, "specialization", 120),
      bio: textField("bio"),
      qualifications: textField("qualifications"),
      experience_years: numeric("experience_years", 0, 75, true),
      consultation_fee: numeric("consultation_fee", 0, 1000000),
      is_available: b.is_available,
      timings: schedule,
    });
  }
  if (user.role === "PATIENT")
    await change(client, "patients", "user_id", user.id, {
      age: b.age === "" || b.age === null ? null : numeric("age", 0, 130, true),
      gender: textField("gender"),
      address: textField("address"),
      blood_group: textField("blood_group"),
      allergies: textField("allergies"),
      emergency_contact: textField("emergency_contact"),
    });
}
async function create(b, role, admin = false) {
  if (!["PATIENT", "DOCTOR", "PHARMACIST", "ADMIN"].includes(role))
    fail(400, "Unknown role");
  const hash = await bcrypt.hash(password(b.password), 10);
  return tx(async (client) => {
    const u = await one(
      "INSERT INTO users(name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING id,role",
      [string(b.name, "name", 100), email(b.email), phone(b.phone), hash, role],
      client,
    );
    if (role === "PATIENT")
      await client.query("INSERT INTO patients(user_id) VALUES($1)", [u.id]);
    if (role === "DOCTOR")
      await client.query(
        "INSERT INTO doctors(user_id,specialization,consultation_fee) VALUES($1,$2,$3)",
        [
          u.id,
          string(b.specialization, "specialization"),
          number(b.consultation_fee, "consultation fee"),
        ],
      );
    await profile(client, u, b, admin);
    return account(u.id, client);
  });
}
export function accounts(api) {
  api.get("/demo", async (req, res) =>
    res.json(
      await rows(
        "SELECT role,email,name FROM users WHERE is_active AND email IN ('admin@medicare.in','dr.rao@medicare.in','priya@medicare.in','pharma@medicare.in') ORDER BY id",
      ),
    ),
  );
  api.post("/register", async (req, res) =>
    res.status(201).json(grant(await create(req.body, "PATIENT"))),
  );
  api.post("/login", async (req, res) => {
    const u = await one(
      "SELECT id,password_hash FROM users WHERE email=$1 AND is_active",
      [email(req.body.email)],
    );
    if (
      !u ||
      typeof req.body.password !== "string" ||
      !(await bcrypt.compare(req.body.password, u.password_hash))
    )
      fail(401, "Incorrect email or password");
    const user = await account(u.id);
    if (req.body.role && String(req.body.role).toUpperCase() !== user.role)
      fail(403, "Choose the role associated with your account");
    res.json(grant(user));
  });
  api.use(async (req, res, next) => {
    let payload;
    try {
      payload = jwt.verify(
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        secret,
        { algorithms: ["HS256"] },
      );
    } catch {
      fail(401, "Please sign in");
    }
    const user = await account(payload.id);
    if (!user?.is_active || payload.v !== user.token_version)
      fail(401, "Please sign in again");
    req.user = user;
    next();
  });
  api.get("/me", (req, res) => res.json(req.user));
  api.patch("/me", async (req, res) => {
    await tx((c) => profile(c, req.user, req.body, false));
    res.json(await account(req.user.id));
  });
  api.put("/me/password", async (req, res) => {
    const hash = await bcrypt.hash(password(req.body.new_password), 10);
    await tx(async (c) => {
      const u = await one(
        "SELECT password_hash FROM users WHERE id=$1 FOR UPDATE",
        [req.user.id],
        c,
      );
      if (
        !(await bcrypt.compare(
          String(req.body.current_password ?? ""),
          u.password_hash,
        ))
      )
        fail(400, "Current password is incorrect");
      await c.query(
        "UPDATE users SET password_hash=$2,token_version=token_version+1 WHERE id=$1",
        [req.user.id, hash],
      );
    });
    res.json(grant(await account(req.user.id)));
  });
  api.get("/users", roles("ADMIN"), (req, res) =>
    page(
      req,
      res,
      accountSelect + (req.query.role ? " WHERE u.role=$1" : ""),
      req.query.role ? [req.query.role] : [],
      ["name", "email", "role"],
      "id DESC",
    ),
  );
  api.post("/users", roles("ADMIN"), async (req, res) =>
    res.status(201).json(await create(req.body, req.body.role, true)),
  );
  api.patch("/users/:id", roles("ADMIN"), async (req, res) => {
    const user = await account(id(req.params.id));
    if (!user) fail(404, "Account not found");
    if (user.id === req.user.id && req.body.is_active === false)
      fail(400, "You cannot deactivate your own account");
    await tx(async (c) => {
      await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [user.id]);
      await profile(c, user, req.body, true);
      if (req.body.is_active === false)
        await c.query(
          "UPDATE users SET token_version=token_version+1 WHERE id=$1",
          [user.id],
        );
    });
    res.json(await account(user.id));
  });
}
