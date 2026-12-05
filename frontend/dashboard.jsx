import React from "react";
import {
  CalendarDays,
  ClipboardList,
  FlaskConical,
  Wallet,
  Activity,
  Users,
  Stethoscope,
  Package,
  Download,
  Pill,
  ArrowUpRight,
  Clock3,
  CalendarPlus,
} from "lucide-react";
import {
  Result,
  clinicDay,
  words,
  money,
  date,
  time,
  Avatar,
  Badge,
  Empty,
} from "./ui";
import { Table } from "./lists";
function csv(data) {
  const cell = (x) =>
    '"' +
    String(x ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const lines = [
    ["Metric", "Value"],
    ...data.metrics.map((m) => [m.label, m.value]),
    [],
    ["Day", "Appointments"],
    ...data.trend.map((m) => [m.label, m.value]),
    [],
    ["Department", "Patients"],
    ...data.departments.map((m) => [m.label, m.value]),
  ];
  const url = URL.createObjectURL(
    new Blob(
      ["\ufeff" + lines.map((r) => r.map(cell).join(",")).join("\r\n")],
      { type: "text/csv" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "medicare-overview.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function Charts({ d }) {
  const max = Math.max(1, ...d.trend.map((p) => +p.value)),
    total = d.departments.reduce((s, p) => s + Number(p.value), 0),
    colors = ["#176754", "#64a995", "#d0a452", "#9f9dcc", "#7297b3", "#be8371"];
  let n = 0;
  let stops = d.departments.map((p, i) => {
    const a = n;
    n += (Number(p.value) / total) * 100;
    return colors[i % colors.length] + " " + a + "% " + n + "%";
  });
  return (
    <div className="chartgrid">
      <section className="panel">
        <div className="row">
          <h2>Appointment activity</h2>
          <small>Last 7 days</small>
        </div>
        <div className="bars">
          {d.trend.map((p, i) => (
            <div className="bar-col" key={i}>
              <small>{p.value}</small>
              <i style={{ height: (+p.value / max) * 95 + 2 + "px" }} />
              <small>
                {String(p.label).length >= 10
                  ? new Date(
                      String(p.label).slice(0, 10) + "T12:00:00",
                    ).toLocaleDateString("en-IN", { weekday: "short" })
                  : p.label}
              </small>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Patients by department</h2>
        {total ? (
          <div className="donutrow">
            <div
              className="donut"
              style={{ background: "conic-gradient(" + stops.join(",") + ")" }}
            />
            <div>
              {d.departments.map((p, i) => (
                <div className="legend" key={p.label}>
                  <i style={{ background: colors[i % colors.length] }} />
                  {p.label}
                  <strong>{p.value}</strong>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Empty>No departmental visits yet.</Empty>
        )}
      </section>
    </div>
  );
}
export function Dashboard({ ctx }) {
  const s = ctx.activity;
  if (!s.data && !s.error) return <div role="status">Loading…</div>;
  return (
    <Result state={s}>
      {(d) => {
        const patient = ctx.role === "PATIENT",
          admin = ctx.role === "ADMIN";
        const visits = d.appointments || [],
          next = d.next_appointment;
        const icons = patient
          ? [CalendarDays, ClipboardList, FlaskConical, Wallet]
          : admin
            ? [Users, Stethoscope, CalendarDays, Wallet]
            : [CalendarDays, Activity, Package, ClipboardList];
        return (
          <>
            <div className="metrics">
              {d.metrics.map((m, i) => {
                const Icon = icons[i % icons.length];
                return (
                  <article key={m.label}>
                    <span className={"metric-icon tone" + i}>
                      <Icon size={20} />
                    </span>
                    <small
                      title={
                        m.label === "Active prescriptions"
                          ? "Prescriptions awaiting their first linked medicine order"
                          : undefined
                      }
                    >
                      {m.label}
                    </small>
                    <strong>
                      {/revenue|spend|sales/i.test(m.label)
                        ? money(m.value)
                        : m.value}
                    </strong>
                  </article>
                );
              })}
            </div>
            {admin ? (
              <>
                <div className="sectionline">
                  <h2>Hospital activity</h2>
                  <button onClick={() => csv(d)}>
                    <Download size={15} /> Export CSV
                  </button>
                </div>
                <Charts d={d} />
              </>
            ) : (
              <div className="quickgrid">
                <section className="feature">
                  <span className="eyebrow">
                    <span className="rule" />
                    {patient
                      ? "NEXT APPOINTMENT"
                      : ctx.role === "DOCTOR"
                        ? "CLINIC SCHEDULE"
                        : "PHARMACY WORKSPACE"}
                  </span>
                  {patient && next && <Avatar name={next.doctor_name} />}
                  <h2>
                    {patient
                      ? next
                        ? next.doctor_name
                        : "Plan your next visit"
                      : ctx.role === "DOCTOR"
                        ? "Today’s patient queue"
                        : "Medicine inventory"}
                  </h2>
                  <p>
                    {patient
                      ? next
                        ? next.specialization +
                          " · " +
                          date(next.appointment_date) +
                          " · " +
                          time(next.slot_time)
                        : "Find a specialist and choose a live appointment time."
                      : ctx.role === "DOCTOR"
                        ? "Review scheduled visits and update patient records."
                        : "Review stock levels and manage the medicine catalogue."}
                  </p>
                  <button
                    onClick={() =>
                      ctx.go(
                        patient
                          ? next
                            ? "Appointments"
                            : "Doctors"
                          : ctx.role === "DOCTOR"
                            ? "Appointments"
                            : "Pharmacy",
                        patient ? next : null,
                      )
                    }
                  >
                    {patient
                      ? next
                        ? "View appointment"
                        : "Find a doctor"
                      : ctx.role === "DOCTOR"
                        ? "Open queue"
                        : "Manage inventory"}
                  </button>
                  {patient && next && (
                    <div className="buttons">
                      <button
                        onClick={() =>
                          ctx.go("Appointments", {
                            ...next,
                            action: "reschedule",
                          })
                        }
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() =>
                          ctx.go("Appointments", {
                            ...next,
                            action: "CANCELLED",
                          })
                        }
                      >
                        Cancel visit
                      </button>
                    </div>
                  )}
                </section>
                <section className="panel">
                  <h2>Quick actions</h2>
                  <div className="actions">
                    {(patient
                      ? [
                          [CalendarPlus, "Book appointment", "Doctors"],
                          [Pill, "Order medicine", "Pharmacy"],
                          [FlaskConical, "Book a lab test", "Labs"],
                          [Download, "View lab reports", "Labs"],
                        ]
                      : ctx.role === "DOCTOR"
                        ? [
                            [CalendarDays, "Review visits", "Appointments"],
                            [
                              ClipboardList,
                              "View prescriptions",
                              "Prescriptions",
                            ],
                          ]
                        : [
                            [Package, "Fulfil orders", "Orders"],
                            [Pill, "Manage stock", "Pharmacy"],
                          ]
                    ).map(([I, label, path]) => (
                      <button
                        key={label}
                        onClick={() =>
                          ctx.go(
                            path,
                            label === "Book a lab test"
                              ? { catalogue: true }
                              : null,
                          )
                        }
                      >
                        <I size={18} />
                        {label}
                        <ArrowUpRight size={14} />
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}
            {ctx.role !== "PHARMACIST" && (
              <section className="panel">
                <div className="sectionline">
                  <h2>
                    {patient
                      ? "Recent visits"
                      : ctx.role === "DOCTOR"
                        ? "Clinic appointments"
                        : "Latest appointments"}
                  </h2>
                  <button
                    className="text"
                    onClick={() => ctx.go("Appointments")}
                  >
                    View all
                  </button>
                </div>
                {visits.length ? (
                  <Table
                    columns={[
                      "Date",
                      patient ? "Doctor" : "Patient",
                      "Reason",
                      "Status",
                      "",
                    ]}
                    rows={visits.slice(0, 6).map((a) => ({
                      id: a.id,
                      onOpen: () => ctx.go("Appointments", a),
                      cells: [
                        <>
                          <strong>{date(a.appointment_date)}</strong>
                          <small>{time(a.slot_time)}</small>
                        </>,
                        patient ? a.doctor_name : a.patient_name,
                        a.reason,
                        <Badge value={a.status} />,
                        <button onClick={() => ctx.go("Appointments", a)}>
                          Details
                        </button>,
                      ],
                    }))}
                  />
                ) : (
                  <Empty>No visits to show.</Empty>
                )}
              </section>
            )}
            {(admin || ctx.role === "PHARMACIST") && (
              <section className="panel">
                <h2>Pharmacy stock alerts</h2>
                {d.low_stock?.length ? (
                  <Table
                    columns={["Medicine", "Units remaining", "Alert"]}
                    rows={d.low_stock.map((m) => ({
                      id: m.id,
                      cells: [m.name, m.stock, <Badge value={m.expiry_date < clinicDay() ? "EXPIRED" : m.stock ? "LOW_STOCK" : "OUT_OF_STOCK"}/>],
                    }))}
                  />
                ) : (
                  <Empty>
                    No stock or expiry alerts.
                  </Empty>
                )}
              </section>
            )}
            {admin && (
              <section className="panel">
                <h2>Recent registrations</h2>
                <Table
                  columns={["Name", "Role", "Registered"]}
                  rows={(d.registrations || []).map((u) => ({
                    id: u.id,
                    cells: [u.name, words(u.role), date(u.created_at)],
                  }))}
                />
              </section>
            )}
          </>
        );
      }}
    </Result>
  );
}
