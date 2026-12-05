import { one, tx } from "./db.js";
import {
  fail,
  string,
  id,
  number,
  date,
  page,
  roles,
  checkedItems,
  scoped,
  today,
} from "./common.js";

export function pharmacy(api) {
  const staff = roles("PHARMACIST", "ADMIN");
  api.get("/medicines", (req, res) =>
    page(
      req,
      res,
      "SELECT * FROM medicines WHERE is_active",
      [],
      ["name", "category"],
      "name,id",
    ),
  );
  function medicine(b) {
    return [
      string(b.name, "medicine name", 160),
      string(b.category, "category", 120),
      String(b.description ?? "").slice(0, 2000),
      number(b.price, "price"),
      number(b.stock, "stock", 0, 10000000, true),
      date(b.expiry_date),
    ];
  }
  api.post("/medicines", staff, async (req, res) =>
    res
      .status(201)
      .json(
        await one(
          "INSERT INTO medicines(name,category,description,price,stock,expiry_date) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
          medicine(req.body),
        ),
      ),
  );
  api.patch("/medicines/:id", staff, async (req, res) =>
    res.json(
      await tx(async (c) => {
        const entry = await one(
          "SELECT * FROM medicines WHERE id=$1 AND is_active FOR UPDATE",
          [id(req.params.id)],
          c,
        );
        if (!entry) fail(404, "Medicine not found");
        return one(
          "UPDATE medicines SET name=$1,category=$2,description=$3,price=$4,stock=$5,expiry_date=$6 WHERE id=$7 RETURNING *",
          [...medicine({ ...entry, ...req.body }), entry.id],
          c,
        );
      }),
    ),
  );
  api.delete("/medicines/:id", staff, async (req, res) => {
    if (
      !(await one(
        "UPDATE medicines SET is_active=false WHERE id=$1 AND is_active RETURNING id",
        [id(req.params.id)],
      ))
    )
      fail(404, "Medicine not found");
    res.json({ ok: true });
  });
  api.get("/orders", roles("PATIENT", "ADMIN", "PHARMACIST"), (req, res) =>
    page(
      req,
      res,
      `SELECT o.*,u.name patient_name,
  (SELECT json_agg(json_build_object('medicine_id',i.medicine_id,'name',m.name,'qty',i.qty,'price',i.price) ORDER BY i.id) FROM order_items i JOIN medicines m ON m.id=i.medicine_id WHERE i.order_id=o.id) items
  FROM orders o JOIN patients p ON p.id=o.patient_id JOIN users u ON u.id=p.user_id WHERE ` +
        scoped(req.user, "o"),
      [],
      ["patient_name", "status", "id"],
      "id DESC",
    ),
  );
  api.post("/orders", roles("PATIENT"), async (req, res) => {
    const b = req.body,
      patient = req.user.profile_id;
    const items = checkedItems(b.items)
      .map((i) => ({
        id: id(i.medicine_id),
        qty: number(i.qty, "quantity", 1, 10000, true),
      }))
      .sort((a, b) => a.id - b.id);
    if (new Set(items.map((i) => i.id)).size !== items.length)
      fail(400, "Combine duplicate cart items");
    res.status(201).json(
      await tx(async (c) => {
        const rx = b.prescription_id ? id(b.prescription_id) : null;
        if (
          rx &&
          !(await one(
            "SELECT 1 FROM prescriptions WHERE id=$1 AND patient_id=$2",
            [rx, patient],
            c,
          ))
        )
          fail(404, "Prescription not found");
        const order = await one(
          "INSERT INTO orders(patient_id,prescription_id,total_amount) VALUES($1,$2,0) RETURNING id",
          [patient, rx],
          c,
        );
        for (const item of items) {
          const m = await one(
            "SELECT * FROM medicines WHERE id=$1 AND is_active FOR UPDATE",
            [item.id],
            c,
          );
          if (!m) fail(400, "Medicine unavailable");
          if (m.expiry_date < today()) fail(400, m.name + " has expired");
          if (m.stock < item.qty)
            fail(400, m.name + ": only " + m.stock + " left in stock");
          await c.query("UPDATE medicines SET stock=stock-$2 WHERE id=$1", [
            m.id,
            item.qty,
          ]);
          await c.query(
            "INSERT INTO order_items(order_id,medicine_id,qty,price) VALUES($1,$2,$3,$4)",
            [order.id, m.id, item.qty, m.price],
          );
        }
        return one(
          "UPDATE orders SET total_amount=(SELECT sum(qty*price) FROM order_items WHERE order_id=$1) WHERE id=$1 RETURNING *",
          [order.id],
          c,
        );
      }),
    );
  });
  api.patch("/orders/:id", staff, async (req, res) => {
    if (req.body.status !== "DELIVERED")
      fail(400, "Choose Delivered to fulfil the order");
    const order = await one(
      "UPDATE orders SET status='DELIVERED' WHERE id=$1 AND status='PENDING' RETURNING *",
      [id(req.params.id)],
    );
    if (!order) fail(409, "Order is no longer pending");
    res.json(order);
  });
}
