import { one, rows } from "./db.js";

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export function string(value, label, max = 1000) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    fail(400, "Enter a valid " + label);
  return value.trim();
}
export function number(value, label, min = 0, max = 10000000, integer = false) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === "" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < min ||
    Number(value) > max ||
    (integer && !Number.isInteger(Number(value)))
  )
    fail(400, "Enter a valid " + label);
  return Number(value);
}
export const id = (value) => number(value, "ID", 1, 2147483647, true);
export function date(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    fail(400, "Enter a valid date");
  return value;
}
export function today(offset = 0) {
  return new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const roles =
  (...allowed) =>
  (req, res, next) =>
    allowed.includes(req.user.role)
      ? next()
      : res.status(403).json({ error: "Access restricted for this role" });
export function scoped(user, alias) {
  if (user.role === "PATIENT")
    return alias + ".patient_id=" + id(user.profile_id);
  if (user.role === "DOCTOR")
    return alias + ".doctor_id=" + id(user.profile_id);
  return "true";
}
// SQL selections, order clauses and search columns come only from route definitions.
export async function page(req, res, sql, args, search, order) {
  const pageSize = number(req.query.limit ?? 10, "page size", 1, 100, true);
  const pageNumber = number(req.query.page ?? 1, "page", 1, 1000000, true);
  const q = String(req.query.q ?? "")
    .trim()
    .slice(0, 200);
  let relation = " FROM (" + sql + ") result";
  if (q && search.length) {
    args = [...args, "%" + q + "%"];
    relation +=
      " WHERE (" +
      search.map((c) => c + "::text ILIKE $" + args.length).join(" OR ") +
      ")";
  }
  const total = Number((await one("SELECT count(*) n" + relation, args)).n);
  const items = await rows(
    "SELECT *" +
      relation +
      " ORDER BY " +
      order +
      " LIMIT " +
      pageSize +
      " OFFSET " +
      (pageNumber - 1) * pageSize,
    args,
  );
  res.json({ items, total, page: pageNumber, page_size: pageSize });
}
export const appointmentSelect = `SELECT a.*,u.name doctor_name,v.name patient_name,d.specialization,d.timings,r.id prescription_id
FROM appointments a JOIN doctors d ON d.id=a.doctor_id JOIN users u ON u.id=d.user_id
JOIN patients p ON p.id=a.patient_id JOIN users v ON v.id=p.user_id LEFT JOIN prescriptions r ON r.appointment_id=a.id`;
export function checkedItems(value) {
  if (!Array.isArray(value) || !value.length || value.length > 100)
    fail(400, "Select between 1 and 100 medicines");
  return value;
}
