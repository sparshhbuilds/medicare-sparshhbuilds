import React, { useState } from "react";
import {
  CalendarDays,
  Star,
  SlidersHorizontal,
  Clock3,
  Stethoscope,
  Plus,
  Trash2,
  Printer,
} from "lucide-react";
import {
  useGet,
  api,
  Result,
  ErrorBox,
  Empty,
  Field,
  Modal,
  Primary,
  Avatar,
  Badge,
  clinicDay,
  date,
  time,
  money,
  words,
} from "./ui";
import { List, Form, Select, Table } from "./lists";
export function PatientSelect() {
  const s = useGet("/users?role=PATIENT&limit=100");
  const [q, setQ] = useState("");
  const found = useGet(
    q ? "/users?role=PATIENT&limit=100&q=" + encodeURIComponent(q) : null,
  );
  return (
    <>
      <Field
        label="Find patient"
        placeholder="Search by name or email"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <Result state={q ? found : s}>
        {(d) => (
          <Select
            label="Patient"
            name="patient_id"
            required
            options={[
              ["", "Select patient"],
              ...d.items
                .filter((x) => x.is_active)
                .map((x) => [x.profile_id, x.name + " · " + x.email]),
            ]}
          />
        )}
      </Result>
    </>
  );
}
export function Doctors({ ctx }) {
  const [filters, setFilters] = useState({ sort: "rating" }),
    [open, setOpen] = useState(false),
    [doctor, setDoctor] = useState(null),
    [book, setBook] = useState(null);
  const change = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const specialties = useGet("/specializations?limit=100", ctx.ver);
  return (
    <>
      <div className="buttons specialty-chips" aria-label="Specializations">
        {[
          "",
          ...(specialties.data?.items || []).map((x) => x.specialization),
        ].map((name) => (
          <button
            key={name}
            aria-pressed={(filters.specialization || "") === name}
            onClick={() => change("specialization", name)}
          >
            {name || "All specialties"}
          </button>
        ))}
      </div>
      <List
        endpoint="/doctors"
        version={ctx.ver}
        filters={filters}
        search="Search by name, specialty or symptom"
        tools={
          <>
            <button onClick={() => setOpen(!open)}>
              <SlidersHorizontal size={16} /> Filters
            </button>
            <select
              aria-label="Sort doctors"
              value={filters.sort}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="rating">Top rated</option>
              <option value="fee">Lowest fee</option>
              <option value="experience">Most experienced</option>
            </select>
          </>
        }
      >
        {(rows) => (
          <div className="cards">
            {rows.map((d) => (
              <article className="card" key={d.id}>
                <div className="row">
                  <Avatar name={d.name} />
                  <span className="rating">
                    <Star size={14} />
                    {d.rating}
                  </span>
                </div>
                <h3>{d.name}</h3>
                <p className="muted">{d.specialization}</p>
                <div className="facts">
                  <span>{d.experience_years} years’ experience</span>
                  <strong>{money(d.consultation_fee)} / visit</strong>
                </div>
                <small>
                  Next slot ·{" "}
                  {d.next_slot
                    ? String(d.next_slot).replace("T", " ").slice(0, 16)
                    : "No availability"}
                </small>
                <div className="buttons">
                  <button className="primary" onClick={() => setBook(d)}>
                    Book visit
                  </button>
                  <button onClick={() => setDoctor(d)}>Profile</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </List>
      {open && (
        <Modal title="Filter doctors" close={() => setOpen(false)}>
          <Form
            submit="Apply filters"
            done={() => setOpen(false)}
            onSave={(v) => setFilters({ ...v, sort: filters.sort })}
          >
            <Field
              label="Specialization"
              name="specialization"
              defaultValue={filters.specialization}
            />
            <div className="fields">
              {[
                ["min_experience", "Minimum years"],
                ["min_rating", "Minimum rating"],
                ["min_fee", "Minimum fee"],
                ["max_fee", "Maximum fee"],
              ].map(([n, l]) => (
                <Field
                  key={n}
                  label={l}
                  name={n}
                  type="number"
                  step="any"
                  min="0"
                  defaultValue={filters[n]}
                />
              ))}
            </div>
            <Select
              label="Availability"
              name="availability"
              defaultValue={filters.availability}
              options={[
                ["", "Any day"],
                ["today", "Today"],
                ["tomorrow", "Tomorrow"],
              ]}
            />
          </Form>
        </Modal>
      )}
      {doctor && (
        <Modal title="Doctor profile" close={() => setDoctor(null)}>
          <Avatar name={doctor.name} />
          <h2>{doctor.name}</h2>
          <p>
            {doctor.specialization} · {doctor.qualifications}
          </p>
          <p>{doctor.bio}</p>
          <dl>
            <dt>Consultation fee</dt>
            <dd>{money(doctor.consultation_fee)}</dd>
            <dt>Clinic hours</dt>
            <dd>
              {time(doctor.timings.start)} – {time(doctor.timings.end)} IST · {doctor.timings.slot_minutes} minutes per visit
              {doctor.timings.weekly_off.length > 0 && " · Closed " + doctor.timings.weekly_off.map(i=>weekdays[i]).join(", ")}
            </dd>
            <dt>Next available appointment</dt>
            <dd>
              {doctor.next_slot
                ? date(doctor.next_slot) +
                  " · " +
                  time(doctor.next_slot.slice(11, 16))
                : "No available slots in the next two weeks"}
            </dd>
          </dl>
          <p className="muted">No reviews yet.</p>
          <button
            className="primary"
            onClick={() => {
              setBook(doctor);
              setDoctor(null);
            }}
          >
            Book appointment
          </button>
        </Modal>
      )}
      {book && <Booking ctx={ctx} doctor={book} close={() => setBook(null)} />}
    </>
  );
}
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function offsetDay(value, offset) {
  const day = new Date(value + "T12:00:00Z");
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}
function ClinicCalendar({ day, off, select }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const first = new Date(month + "-01T12:00:00Z");
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  function shift(n) {
    const start = new Date(first);
    start.setUTCMonth(start.getUTCMonth() + n);
    setMonth(start.toISOString().slice(0, 7));
  }
  return (
    <fieldset>
      <legend>Visit date</legend>
      <div className="row">
        <button
          type="button"
          disabled={month <= clinicDay().slice(0, 7)}
          onClick={() => shift(-1)}
        >
          Previous month
        </button>
        <strong>
          {first.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <button type="button" onClick={() => shift(1)}>
          Next month
        </button>
      </div>
      <div className="clinic-calendar">
        {weekdays.map((w) => (
          <small key={w}>{w}</small>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={"pad" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const value = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <button
              type="button"
              key={value}
              aria-label={value}
              aria-pressed={day === value}
              disabled={
                value < clinicDay() || off.includes((first.getUTCDay() + i) % 7)
              }
              onClick={() => select(value)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
export function Booking({ ctx, doctor, appointment, close }) {
  const off = doctor.timings?.weekly_off || [];
  const [day, setDay] = useState(() => {
      let initial = doctor.next_slot?.slice(0, 10) || clinicDay();
      while (off.includes(new Date(initial + "T12:00:00Z").getUTCDay()))
        initial = offsetDay(initial, 1);
      return initial;
    }),
    [slot, setSlot] = useState(""),
    [attempt, setAttempt] = useState(0);
  const s = useGet("/doctors/" + doctor.id + "/slots?date=" + day, attempt);
  return (
    <Modal
      title={appointment ? "Reschedule appointment" : "Book appointment"}
      close={close}
    >
      <p className="summaryline">
        <Stethoscope size={19} />
        {doctor.name} · {doctor.specialization}
      </p>
      <Form
        submit={appointment ? "Confirm new time" : "Confirm booking"}
        onSave={async (d) => {
          if (!slot) throw new Error("Choose an available time");
          try {
            return await api(
              appointment ? "/appointments/" + appointment.id : "/appointments",
              {
                method: appointment ? "PATCH" : "POST",
                body: {
                  ...d,
                  doctor_id: doctor.id,
                  slot_time: slot,
                  appointment_date: day,
                },
              },
            );
          } catch (e) {
            setAttempt((v) => v + 1);
            setSlot("");
            throw e;
          }
        }}
        done={(r) => {
          ctx.refresh(
            "Appointment " +
              (appointment ? "rescheduled" : "booked") +
              " · #" +
              (r.id ?? r.appointment?.id ?? appointment?.id ?? ""),
          );
          close();
        }}
      >
        {ctx.role === "ADMIN" && !appointment && <PatientSelect />}
        <ClinicCalendar
          day={day}
          off={off}
          select={(value) => {
            setDay(value);
            setSlot("");
          }}
        />
        <strong className="fieldlabel">Available times</strong>
        <Result state={s}>
          {(d) =>
            d.slots.length ? (
              <div className="slots">
                {d.slots.map((x) => (
                  <label
                    key={x.time}
                    className={
                      (!x.available ? "disabled " : "") +
                      (slot === x.time ? "chosen" : "")
                    }
                  >
                    <input
                      type="radio"
                      required
                      name="slot"
                      disabled={!x.available}
                      checked={slot === x.time}
                      onChange={() => setSlot(x.time)}
                    />
                    {time(x.time)}
                  </label>
                ))}
              </div>
            ) : (
              <Empty>No clinic hours on this date.</Empty>
            )
          }
        </Result>
        {!appointment && (
          <Field label="Reason for visit">
            <textarea name="reason" required maxLength="1000" />
          </Field>
        )}
        {!slot && <p className="muted">Select an available time to confirm.</p>}
      </Form>
    </Modal>
  );
}
export function Appointments({ ctx, start = "" }) {
  const [period, setPeriod] = useState(start),
    [selected, setSelected] = useState(ctx.visit),
    [mode, setMode] = useState(
      ctx.visit?.action || (ctx.visit ? "details" : ""),
    );
  const staff = ["DOCTOR", "ADMIN"].includes(ctx.role);
  const open = (a, m) => {
    setSelected(a);
    setMode(m);
  };
  return (
    <>
      <List
        endpoint="/appointments"
        version={ctx.ver}
        filters={{ period }}
        search="Search appointments"
        tools={
          <select
            aria-label="Visit period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {[
              ["", "All visits"],
              ["today", "Today"],
              ["upcoming", "Upcoming"],
              ["past", "Past"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        }
      >
        {(rows) => (
          <Table
            columns={[
              "Visit",
              ctx.role === "PATIENT" ? "Doctor" : "Patient",
              "Reason",
              "Status",
              "",
            ]}
            rows={rows.map((a) => ({
              id: a.id,
              cells: [
                <>
                  <strong>{date(a.appointment_date)}</strong>
                  <small>
                    {time(a.slot_time)} · #{a.id}
                  </small>
                </>,
                ctx.role === "PATIENT" ? a.doctor_name : a.patient_name,
                a.reason,
                <Badge value={a.status} />,
                <button onClick={() => open(a, "details")}>
                  View details
                </button>,
              ],
            }))}
          />
        )}
      </List>
      {selected && mode === "details" && (
        <Modal
          title={"Appointment #" + selected.id}
          close={() => setSelected(null)}
        >
          <Badge value={selected.status} />
          <h3>{selected.doctor_name}</h3>
          <p>
            {selected.patient_name} · {date(selected.appointment_date)} ·{" "}
            {time(selected.slot_time)}
          </p>
          <p>{selected.reason}</p>
          <div className="buttons">
            {selected.status === "CONFIRMED" && ctx.role !== "DOCTOR" && (
              <>
                <button onClick={() => setMode("reschedule")}>
                  Reschedule
                </button>
                <button onClick={() => setMode("CANCELLED")}>
                  Cancel visit
                </button>
              </>
            )}
            {selected.status === "CONFIRMED" && staff && (
              <>
                <button onClick={() => setMode("COMPLETED")}>
                  Complete visit
                </button>
                <button onClick={() => setMode("NO_SHOW")}>Mark no-show</button>
              </>
            )}
            {selected.status === "COMPLETED" && staff && (
              <button onClick={() => setMode("rx")}>
                {selected.prescription_id ? "Edit" : "Write"} prescription
              </button>
            )}
            {selected.prescription_id && (
              <button
                onClick={() => {
                  ctx.go("Prescriptions", selected);
                  setSelected(null);
                }}
              >
                View prescription
              </button>
            )}
          </div>
        </Modal>
      )}
      {selected && ["CANCELLED", "COMPLETED", "NO_SHOW"].includes(mode) && (
        <Modal
          title={"Mark visit " + words(mode).toLowerCase() + "?"}
          close={() => setSelected(null)}
        >
          <p>
            {selected.patient_name} · {selected.doctor_name} ·{" "}
            {date(selected.appointment_date)}
          </p>
          <Form
            submit="Confirm"
            onSave={() =>
              api("/appointments/" + selected.id, {
                method: "PATCH",
                body: { status: mode },
              })
            }
            done={() => {
              ctx.refresh("Appointment updated");
              setSelected(null);
            }}
          />
        </Modal>
      )}
      {selected && mode === "reschedule" && (
        <Booking
          ctx={ctx}
          appointment={selected}
          doctor={{
            id: selected.doctor_id,
            name: selected.doctor_name,
            specialization: selected.specialization,
            timings: selected.timings,
          }}
          close={() => setSelected(null)}
        />
      )}
      {selected && mode === "rx" && (
        <RxEditor ctx={ctx} visit={selected} close={() => setSelected(null)} />
      )}
    </>
  );
}
const blankRx = () => ({
  medicine_id: "",
  dose: "",
  frequency: "",
  duration: "",
  quantity: 1,
});
function RxEditor({ ctx, visit, close }) {
  const [search, setSearch] = useState(""),
    [lines, setLines] = useState([blankRx()]),
    [notes, setNotes] = useState("");
  const meds = useGet("/medicines?limit=100&q=" + encodeURIComponent(search)),
    existing = useGet(
      visit.prescription_id
        ? "/prescriptions?appointment_id=" + visit.id
        : null,
    );
  React.useEffect(() => {
    let rx = existing.data?.items?.find((x) => x.id === visit.prescription_id);
    if (rx) {
      setNotes(rx.notes || "");
      setLines(rx.items);
    }
  }, [existing.data]);
  const tests = useGet("/lab-tests?limit=100");
  const edit = (i, key, val) =>
    setLines(lines.map((x, k) => (k === i ? { ...x, [key]: val } : x)));
  return (
    <Modal title="Prescription editor" close={close}>
      <p>
        {visit.patient_name} · Visit #{visit.id}
      </p>
      <Form
        onSave={() =>
          api("/prescriptions", {
            method: "POST",
            body: {
              appointment_id: visit.id,
              notes,
              items: lines.map((l) => ({
                ...l,
                quantity: Number(l.quantity),
                medicine_id: Number(l.medicine_id),
              })),
            },
          })
        }
        done={() => {
          ctx.refresh("Prescription saved");
          close();
        }}
        submit="Save prescription"
      >
        <Field
          label="Search medicine master"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {lines.map((l, i) => (
          <div className="rxline" key={i}>
            <div className="row">
              <strong>Medicine {i + 1}</strong>
              {lines.length > 1 && (
                <button
                  type="button"
                  className="icon"
                  aria-label="Remove medicine"
                  onClick={() => setLines(lines.filter((_, k) => k !== i))}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <Select
              label="Medicine"
              value={l.medicine_id}
              onChange={(e) => edit(i, "medicine_id", e.target.value)}
              required
              options={[
                ["", "Select a medicine"],
                ...(l.medicine_id &&
                !meds.data?.items.some((m) => m.id == l.medicine_id)
                  ? [[l.medicine_id, l.name || "Selected medicine"]]
                  : []),
                ...(meds.data?.items || []).map((m) => [m.id, m.name]),
              ]}
            />
            <div className="fields">
              {["dose", "frequency", "duration", "quantity"].map((k) => (
                <Field
                  key={k}
                  label={words(k)}
                  type={k === "quantity" ? "number" : "text"}
                  min={k === "quantity" ? 1 : undefined}
                  required
                  value={l[k]}
                  onChange={(e) => edit(i, k, e.target.value)}
                />
              ))}
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setLines([...lines, blankRx()])}>
          <Plus size={16} />
          Add medicine
        </button>
        <Field label="Patient advice">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </Form>
      <details>
        <summary>Order a lab test for this visit</summary>
        <Form
          onSave={(d) =>
            api("/labs", {
              method: "POST",
              body: {
                ...d,
                appointment_id: visit.id,
                patient_id: visit.patient_id,
              },
            })
          }
          done={() => ctx.refresh("Lab test booked")}
          submit="Order test"
        >
          <Select
            label="Test"
            name="lab_test_id"
            required
            options={[
              ["", "Select a test"],
              ...(tests.data?.items || []).map((t) => [t.id, t.name]),
            ]}
          />
          <Field
            label="Date"
            name="booking_date"
            type="date"
            required
            min={clinicDay()}
            defaultValue={clinicDay()}
          />
        </Form>
      </details>
    </Modal>
  );
}
export function Prescriptions({ ctx }) {
  const [rx, setRx] = useState(null);
  const linked = useGet(
    ctx.visit?.prescription_id
      ? "/prescriptions?appointment_id=" + ctx.visit.id
      : null,
  );
  React.useEffect(() => {
    if (linked.data?.items?.[0]) setRx(linked.data.items[0]);
  }, [linked.data]);
  return (
    <>
      <List
        endpoint="/prescriptions"
        version={ctx.ver}
        search="Search prescriptions"
      >
        {(rows) => (
          <Table
            columns={["Prescription", "Patient", "Doctor", "Date", ""]}
            rows={rows.map((x) => ({
              id: x.id,
              cells: [
                "Rx #" + x.id,
                x.patient_name,
                x.doctor_name,
                date(x.created_at),
                <button onClick={() => setRx(x)}>View prescription</button>,
              ],
            }))}
          />
        )}
      </List>
      {rx && (
        <Modal title={"Prescription #" + rx.id} close={() => setRx(null)}>
          <p>
            {rx.patient_name} · {rx.doctor_name}
          </p>
          <small>
            Visit #{rx.appointment_id} · {date(rx.created_at)}
          </small>
          {rx.items.map((m, i) => (
            <div className="rxline" key={i}>
              <strong>{m.name}</strong>
              <p>
                {m.dose} · {m.frequency} · {m.duration} · Qty {m.quantity}
              </p>
            </div>
          ))}
          <p>{rx.notes}</p>
          <div className="buttons noprint">
            <button onClick={() => window.print()}>
              <Printer size={16} /> Print / save PDF
            </button>
            {ctx.role === "PATIENT" && (
              <button className="primary" onClick={() => ctx.orderRx(rx)}>
                Order medicines
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
