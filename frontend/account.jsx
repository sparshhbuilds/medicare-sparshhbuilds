import React, { useState } from "react";
import { Plus, UserRound, KeyRound } from "lucide-react";
import { Field, Modal, api, Result, useGet, words, Badge, Avatar } from "./ui";
import { List, Form, Select, Table } from "./lists";
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
function ClinicHours({ timings }) {
  const t = timings || {
    start: "09:00",
    end: "17:00",
    slot_minutes: 30,
    weekly_off: [0],
  };
  return (
    <fieldset>
      <legend>Clinic hours</legend>
      <div className="fields">
        <Field
          label="Opening time"
          name="clinicStart"
          type="time"
          defaultValue={t.start}
          required
        />
        <Field
          label="Closing time"
          name="clinicEnd"
          type="time"
          defaultValue={t.end}
          required
        />
        <Field
          label="Minutes per visit"
          name="clinicStep"
          type="number"
          min="5"
          max="240"
          defaultValue={t.slot_minutes}
          required
        />
      </div>
      <p>Weekly days off</p>
      <div className="weekday-options">
        {weekdays.map((day, i) => (
          <label key={day}>
            <input
              name={"off" + i}
              type="checkbox"
              defaultChecked={t.weekly_off.includes(i)}
            />
            {day}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function ProfileFields({ u, role }) {
  return (
    <>
      <Field label="Full name" name="name" defaultValue={u.name} required />
      <Field
        label="Phone"
        type="tel"
        pattern="[0-9]{10}"
        title="Enter 10 digits"
        name="phone"
        required
        defaultValue={u.phone}
      />
      <Field label="Address" name="address" defaultValue={u.address} />
      {role === "PATIENT" && (
        <>
          <div className="fields">
            <Field
              label="Age"
              name="age"
              type="number"
              min="0"
              max="130"
              defaultValue={u.age}
            />
            <Select
              label="Blood group"
              name="blood_group"
              defaultValue={u.blood_group || ""}
              options={["", "O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]}
            />
          </div>
          <Field
            label="Allergies"
            name="allergies"
            defaultValue={u.allergies}
          />
        </>
      )}
      {role === "DOCTOR" && (
        <>
          <Field
            label="Specialization"
            name="specialization"
            defaultValue={u.specialization}
            required
          />
          <Field
            label="Qualifications"
            name="qualifications"
            defaultValue={u.qualifications}
          />
          <div className="fields">
            <Field
              label="Consultation fee (₹)"
              name="consultation_fee"
              type="number"
              min="0"
              step=".01"
              defaultValue={u.consultation_fee}
              required
            />
            <Field
              label="Experience (years)"
              name="experience_years"
              type="number"
              min="0"
              defaultValue={u.experience_years ?? 0}
            />
          </div>
          <Field label="Professional bio">
            <textarea name="bio" defaultValue={u.bio} />
          </Field>
          <ClinicHours timings={u.timings} />
        </>
      )}
    </>
  );
}
function body(d) {
  const b = { ...d };
  for (const k of ["age", "experience_years", "consultation_fee"])
    if (k in b) b[k] = b[k] === "" ? null : Number(b[k]);
  if (b.clinicStart) {
    b.timings = {
      start: b.clinicStart,
      end: b.clinicEnd,
      slot_minutes: Number(b.clinicStep),
      weekly_off: weekdays.flatMap((_, i) => (b["off" + i] ? [i] : [])),
    };
    for (const k of [
      "clinicStart",
      "clinicEnd",
      "clinicStep",
      ...weekdays.map((_, i) => "off" + i),
    ])
      delete b[k];
  }
  return b;
}
export function Profile({ ctx }) {
  const s = useGet("/me", ctx.ver);
  return (
    <Result state={s}>
      {(u) => (
        <div className="account-layout">
          <section className="panel">
            <h2>
              <UserRound size={20} /> Personal profile
            </h2>
            <p className="muted">
              {u.email} · {words(u.role)}
            </p>
            <Form
              onSave={(d) => api("/me", { method: "PATCH", body: body(d) })}
              done={() => {
                ctx.refresh("Profile updated");
                ctx.reloadUser();
              }}
            >
              <ProfileFields u={u} role={ctx.role} />
            </Form>
          </section>
          <section className="panel">
            <h2>
              <KeyRound size={20} /> Change password
            </h2>
            <Form
              submit="Update password"
              onSave={(d) => api("/me/password", { method: "PUT", body: d })}
              done={(session) => {
                localStorage.setItem("medicare-token", session.token);
                ctx.refresh("Password updated");
              }}
            >
              <Field
                label="Current password"
                name="current_password"
                type="password"
                autoComplete="current-password"
                required
              />
              <Field
                label="New password"
                name="new_password"
                type="password"
                autoComplete="new-password"
                required
                minLength="6"
              />
            </Form>
          </section>
        </div>
      )}
    </Result>
  );
}
export function People({ ctx }) {
  const [user, setUser] = useState(null),
    [role, setRole] = useState("PATIENT"),
    [filter, setFilter] = useState("");
  return (
    <>
      <List
        endpoint="/users"
        version={ctx.ver}
        filters={{ role: filter }}
        search="Search by name or email"
        tools={
          <>
            <select
              aria-label="Filter role"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["", "PATIENT", "DOCTOR", "PHARMACIST", "ADMIN"].map((v) => (
                <option key={v} value={v}>
                  {v ? words(v) : "All roles"}
                </option>
              ))}
            </select>
            <button
              className="primary"
              onClick={() => {
                setUser({});
                setRole("PATIENT");
              }}
            >
              <Plus size={15} /> Add person
            </button>
          </>
        }
      >
        {(rows) => (
          <Table
            columns={["Person", "Role", "Status", ""]}
            rows={rows.map((u) => ({
              id: u.id,
              cells: [
                <>
                  <strong>{u.name}</strong>
                  <small>{u.email}</small>
                </>,
                words(u.role),
                <Badge value={u.is_active ? "ACTIVE" : "INACTIVE"} />,
                <button
                  onClick={() => {
                    setUser(u);
                    setRole(u.role);
                  }}
                >
                  Manage
                </button>,
              ],
            }))}
          />
        )}
      </List>
      {user && (
        <Modal
          title={user.id ? "Manage account" : "New account"}
          close={() => setUser(null)}
        >
          <Form
            onSave={(d) =>
              api("/users" + (user.id ? "/" + user.id : ""), {
                method: user.id ? "PATCH" : "POST",
                body: {
                  ...body(d),
                  ...(!user.id ? { role } : {}),
                  is_active: d.is_active !== "false",
                },
              })
            }
            done={() => {
              ctx.refresh("Account saved");
              setUser(null);
            }}
          >
            {!user.id && (
              <>
                <Select
                  label="Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  options={["PATIENT", "DOCTOR", "PHARMACIST", "ADMIN"].map(
                    (r) => [r, words(r)],
                  )}
                />
                <Field label="Email" type="email" name="email" required />
                <Field
                  label="Initial password"
                  type="password"
                  name="password"
                  minLength="6"
                  required
                />
              </>
            )}
            <ProfileFields u={user} role={role} />
            <Select
              label="Account status"
              name="is_active"
              defaultValue={user.is_active !== false ? "true" : "false"}
              options={[
                ["true", "Active"],
                ["false", "Inactive"],
              ]}
            />
          </Form>
        </Modal>
      )}
    </>
  );
}
