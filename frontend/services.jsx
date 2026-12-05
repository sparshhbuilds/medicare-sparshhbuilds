import React, { useState } from "react";
import { ShoppingBag, Plus, Minus, Trash2, Download } from "lucide-react";
import {
  Field,
  Modal,
  Empty,
  api,
  Result,
  useGet,
  words,
  money,
  date,
  clinicDay,
  Badge,
  ErrorBox,
  useAction,
} from "./ui";
import { List, Form, Select, Table } from "./lists";
import { PatientSelect } from "./care";
export function Pharmacy({ ctx }) {
  const [edit, setEdit] = useState(null),
    [cartOpen, setCartOpen] = useState(false),
    [remove, setRemove] = useState(false);
  const staff = ctx.role !== "PATIENT",
    { cart, setCart } = ctx;
  const count = cart.items.reduce((a, b) => a + b.qty, 0);
  function add(m) {
    setCart((c) => ({
      ...c,
      items: c.items.some((x) => x.medicine_id === m.id)
        ? c.items.map((x) =>
            x.medicine_id === m.id ? { ...x, qty: x.qty + 1 } : x,
          )
        : [
            ...c.items,
            { medicine_id: m.id, name: m.name, price: m.price, qty: 1 },
          ],
    }));
    ctx.notify(m.name + " added to cart");
  }
  return (
    <>
      <List
        endpoint="/medicines"
        version={ctx.ver}
        search="Search medicines or categories"
        tools={
          staff ? (
            <button
              className="primary"
              onClick={() => {
                setRemove(false);
                setEdit({});
              }}
            >
              <Plus size={17} />
              Add medicine
            </button>
          ) : (
            <button className="primary" onClick={() => setCartOpen(true)}>
              <ShoppingBag size={16} />
              Cart ({count})
            </button>
          )
        }
      >
        {(rows) => (
          <Table
            columns={["Medicine", "Unit price", "Stock", "Expiry", ""]}
            rows={rows.map((m) => ({
              id: m.id,
              cells: [
                <>
                  <strong>{m.name}</strong>
                  <small>{m.category}</small>
                </>,
                money(m.price),
                <>
                  <strong>{m.stock} units</strong>
                  {m.stock < 10 && (
                    <Badge value={m.stock ? "LOW_STOCK" : "OUT_OF_STOCK"} />
                  )}
                </>,
                <>
                  {date(m.expiry_date)}
                  {String(m.expiry_date).slice(0, 10) < clinicDay() && (
                    <Badge value="EXPIRED" />
                  )}
                </>,
                staff ? (
                  <button
                    onClick={() => {
                      setEdit(m);
                      setRemove(false);
                    }}
                  >
                    Edit
                  </button>
                ) : (
                  <button
                    disabled={
                      !m.stock ||
                      String(m.expiry_date).slice(0, 10) < clinicDay()
                    }
                    onClick={() => add(m)}
                  >
                    Add to cart
                  </button>
                ),
              ],
            }))}
          />
        )}
      </List>
      {cartOpen && (
        <Modal title="Medicine cart" close={() => setCartOpen(false)}>
          {cart.items.length ? (
            <Form
              onSave={() =>
                api("/orders", {
                  method: "POST",
                  body: {
                    prescription_id: cart.prescription_id,
                    items: cart.items.map(({ medicine_id, qty }) => ({
                      medicine_id,
                      qty,
                    })),
                  },
                })
              }
              done={() => {
                ctx.setCart({ items: [] });
                ctx.refresh("Order placed");
                ctx.go("Orders");
              }}
              submit="Place order"
            >
              {cart.items.map((x, i) => (
                <div className="cart-row" key={i}>
                  <strong>{x.name}</strong>
                  <Field
                    label="Quantity"
                    type="number"
                    min="1"
                    max="9999"
                    required
                    value={x.qty || ""}
                    onChange={(e) =>
                      setCart((c) => ({
                        ...c,
                        items: c.items.map((m, k) =>
                          i === k ? { ...m, qty: Number(e.target.value) } : m,
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="icon"
                    aria-label={"Remove " + x.name}
                    onClick={() =>
                      setCart((c) => ({
                        ...c,
                        items: c.items.filter((_, k) => i !== k),
                      }))
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
              {cart.items.every((x) => x.price != null) && (
                <h3>
                  Total{" "}
                  {money(cart.items.reduce((s, x) => s + x.price * x.qty, 0))}
                </h3>
              )}
            </Form>
          ) : (
            <Empty>Your cart is empty.</Empty>
          )}
        </Modal>
      )}
      {edit && (
        <Modal
          title={
            remove
              ? "Archive medicine"
              : edit.id
                ? "Edit medicine"
                : "Add medicine"
          }
          close={() => setEdit(null)}
        >
          {remove ? (
            <Form
              onSave={() => api("/medicines/" + edit.id, { method: "DELETE" })}
              done={() => {
                ctx.refresh("Medicine archived");
                setEdit(null);
              }}
              submit="Archive medicine"
            >
              <p>
                Remove {edit.name} from the catalogue? Its previous orders and
                prescriptions remain available.
              </p>
            </Form>
          ) : (
            <Form
              onSave={(d) =>
                api("/medicines" + (edit.id ? "/" + edit.id : ""), {
                  method: edit.id ? "PATCH" : "POST",
                  body: {
                    ...d,
                    price: Number(d.price),
                    stock: Number(d.stock),
                  },
                })
              }
              done={() => {
                ctx.refresh("Medicine saved");
                setEdit(null);
              }}
            >
              {[
                ["name", "Medicine name"],
                ["category", "Category"],
                ["description", "Description"],
                ["price", "Unit price (₹)", "number"],
                ["stock", "Units in stock", "number"],
                ["expiry_date", "Expiry date", "date"],
              ].map(([n, l, t]) => (
                <Field
                  key={n}
                  label={l}
                  name={n}
                  type={t || "text"}
                  min="0"
                  step={n === "price" ? "0.01" : undefined}
                  required={n !== "description"}
                  defaultValue={
                    n === "expiry_date"
                      ? String(edit[n] || "").slice(0, 10)
                      : edit[n]
                  }
                />
              ))}
              {edit.id && (
                <button type="button" onClick={() => setRemove(true)}>
                  Archive medicine
                </button>
              )}
            </Form>
          )}
        </Modal>
      )}
    </>
  );
}
export function Orders({ ctx }) {
  const [o, setO] = useState(null);
  return (
    <>
      <List
        endpoint="/orders"
        version={ctx.ver}
        search="Search medicine orders"
      >
        {(rows) => (
          <Table
            columns={["Order", "Patient", "Total", "Status", ""]}
            rows={rows.map((x) => ({
              id: x.id,
              cells: [
                <>
                  <strong>Order #{x.id}</strong>
                  <small>{date(x.created_at)}</small>
                </>,
                x.patient_name,
                money(x.total_amount),
                <Badge value={x.status} />,
                <button onClick={() => setO(x)}>Details</button>,
              ],
            }))}
          />
        )}
      </List>
      {o && (
        <Modal title={"Order #" + o.id} close={() => setO(null)}>
          <Badge value={o.status} />
          <p>
            {o.patient_name} · {date(o.created_at)}
          </p>
          {(o.items || []).map((m, i) => (
            <div className="row line" key={i}>
              <strong>{m.name}</strong>
              <span>
                {m.qty} × {money(m.price)}
              </span>
            </div>
          ))}
          <h3>Total {money(o.total_amount)}</h3>
          {ctx.role !== "PATIENT" && o.status === "PENDING" && (
            <Form
              submit="Mark delivered"
              onSave={() =>
                api("/orders/" + o.id, {
                  method: "PATCH",
                  body: { status: "DELIVERED" },
                })
              }
              done={() => {
                ctx.refresh("Order delivered");
                setO(null);
              }}
            />
          )}
        </Modal>
      )}
    </>
  );
}
export function Labs({ ctx }) {
  const [test, setTest] = useState(null),
    [tab, setTab] = useState(
      ctx.visit?.catalogue ? "Test catalogue" : "Bookings",
    ),
    [booking, setBooking] = useState(null);
  const { act, error } = useAction();
  async function download(id) {
    const data = await api("/labs/" + id + "/report", { blob: true }),
      url = URL.createObjectURL(data),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MediCare-lab-" + id + ".pdf";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <>
      <div className="tabs">
        {["Bookings", "Test catalogue"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <ErrorBox>{error}</ErrorBox>
      {tab === "Bookings" ? (
        <List
          key="bookings"
          endpoint="/labs"
          version={ctx.ver}
          search="Search lab bookings"
        >
          {(rows) => (
            <Table
              columns={["Test", "Patient", "Date", "Status", ""]}
              rows={rows.map((b) => ({
                id: b.id,
                cells: [
                  b.test_name,
                  b.patient_name,
                  date(b.booking_date),
                  <Badge value={b.status} />,
                  b.status === "REPORT_READY" ? (
                    <button onClick={() => act(() => download(b.id))}>
                      <Download size={15} /> Report
                    </button>
                  ) : ctx.role === "ADMIN" ? (
                    <button onClick={() => setBooking(b)}>Update status</button>
                  ) : (
                    "—"
                  ),
                ],
              }))}
            />
          )}
        </List>
      ) : (
        <List
          key="tests"
          endpoint="/lab-tests"
          version={ctx.ver}
          search="Search lab tests"
        >
          {(rows) => (
            <div className="cards">
              {rows.map((t) => (
                <article className="card" key={t.id}>
                  <h3>{t.name}</h3>
                  <p className="muted">{t.description}</p>
                  <div className="facts">
                    <span>{t.turnaround_hours} hour turnaround</span>
                    <strong>{money(t.price)}</strong>
                  </div>
                  {ctx.role !== "DOCTOR" && (
                    <button onClick={() => setTest(t)}>Book test</button>
                  )}
                </article>
              ))}
            </div>
          )}
        </List>
      )}
      {test && (
        <Modal title={"Book " + test.name} close={() => setTest(null)}>
          <Form
            submit="Confirm lab booking"
            onSave={(d) =>
              api("/labs", {
                method: "POST",
                body: { ...d, lab_test_id: test.id },
              })
            }
            done={() => {
              ctx.refresh("Lab test booked");
              setTest(null);
              setTab("Bookings");
            }}
          >
            {ctx.role === "ADMIN" && <PatientSelect />}
            <Field
              label="Booking date"
              name="booking_date"
              type="date"
              min={clinicDay()}
              defaultValue={clinicDay()}
              required
            />
          </Form>
        </Modal>
      )}
      {booking && (
        <Modal title="Update lab booking" close={() => setBooking(null)}>
          <p>
            {booking.test_name} · {booking.patient_name}
          </p>
          <Form
            submit={
              booking.status === "BOOKED"
                ? "Mark sample collected"
                : "Release demo report"
            }
            onSave={() =>
              api("/labs/" + booking.id, {
                method: "PATCH",
                body: {
                  status:
                    booking.status === "BOOKED"
                      ? "SAMPLE_COLLECTED"
                      : "REPORT_READY",
                },
              })
            }
            done={() => {
              ctx.refresh("Lab status updated");
              setBooking(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
