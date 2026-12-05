import express from "express";
import path from "node:path";
import { root } from "./db.js";
import { accounts } from "./accounts.js";
import { appointments } from "./appointments.js";
import { pharmacy } from "./pharmacy.js";
import { labs } from "./labs.js";
import { dashboard } from "./dashboard.js";

const app = express(),
  api = express.Router();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
api.use((req, res, next) => {
  req.body ??= {};
  res.set("Cache-Control", "no-store");
  next();
});
accounts(api);
appointments(api);
pharmacy(api);
labs(api);
dashboard(api);
api.use((req, res) => res.status(404).json({ error: "API route not found" }));
app.use("/api", api);
app.use(express.static(path.join(root, "dist")));
app.get("/{*route}", (req, res) =>
  res.sendFile(path.join(root, "dist", "index.html")),
);
app.use((err, req, res, next) => {
  let status = err.status || 500,
    message = err.message;
  if (err.code === "23505") {
    status = 409;
    message =
      err.constraint === "users_email_key"
        ? "Email already registered"
        : err.constraint === "appointments_patient_slot"
          ? "Patient already has an appointment at this time"
          : "Slot already booked";
  } else if (
    ["23503", "23514", "23502", "22007", "22003", "22P02", "22008"].includes(
      err.code,
    )
  ) {
    status = 400;
    message = "Check the selected record and field values";
  }
  if (status >= 500) {
    console.error(err);
    message = "Unable to complete request";
  }
  res.status(status).json({ error: message });
});
export const server = app.listen(
  Number(process.env.PORT || 3100),
  process.env.HOST || "127.0.0.1",
  () =>
    console.log(
      "MediCare listening on http://" +
        (process.env.HOST || "127.0.0.1") +
        ":" +
        server.address().port,
    ),
);
