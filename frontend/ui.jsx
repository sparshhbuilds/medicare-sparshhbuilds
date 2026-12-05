import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  HeartPulse,
  CalendarDays,
  Pill,
  FlaskConical,
  LayoutDashboard,
  ClipboardList,
  Stethoscope,
  Users,
  UserRound,
  Package,
  Search,
  Inbox,
  X,
  LoaderCircle,
} from "lucide-react";

export const icons = {
  Overview: LayoutDashboard,
  Doctors: Stethoscope,
  Appointments: CalendarDays,
  Prescriptions: ClipboardList,
  Pharmacy: Pill,
  Orders: Package,
  Labs: FlaskConical,
  People: Users,
  Profile: UserRound,
};
export const roles = ["Patient", "Doctor", "Pharmacist", "Admin"];
export const words = (v) =>
  String(v ?? "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
export const money = (v) =>
  "₹" + Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const clinicDay = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function date(v) {
  if (!v) return "—";
  return new Date(String(v).slice(0, 10) + "T12:00:00").toLocaleDateString(
    "en-IN",
    { day: "numeric", month: "short", year: "numeric" },
  );
}
export function time(v) {
  if (!v) return "";
  let [h, m] = String(v).split(":");
  return (
    (Number(h) % 12 || 12) + ":" + m + " " + (Number(h) >= 12 ? "PM" : "AM")
  );
}
export function logo() {
  return (
    <span className="brand">
      <span className="mark">
        <Plus size={24} strokeWidth={4} />
      </span>
      MediCare
    </span>
  );
}
export function Avatar({ name = "" }) {
  return (
    <span className="avatar">
      {name
        .replace(/^Dr\.? /, "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}
export function Badge({ value }) {
  return (
    <span className={"badge " + String(value).toLowerCase()}>
      {words(value)}
    </span>
  );
}
export function Empty({ children = "No records found." }) {
  return (
    <div className="empty">
      <Inbox size={23} />
      <span>{children}</span>
    </div>
  );
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <LoaderCircle className="spin" />
      Loading…
    </div>
  );
}
export function ErrorBox({ children }) {
  return children ? (
    <p role="alert" className="error">
      {children}
    </p>
  ) : null;
}
export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}
export function SearchBox({ value, set, placeholder = "Search records" }) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function Modal({ title, close, children }) {
  const dialog = React.useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    dialog.current?.focus();
    return () => opener?.focus?.();
  }, []);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const controls = [...dialog.current.querySelectorAll("button,input,select,textarea,a[href],summary")]
          .filter(element => !element.disabled && element.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return createPortal(
    <div
      className="veil"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        ref={dialog}
        tabIndex={-1}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>, document.body
  );
}
export async function api(path, { method = "GET", body, blob = false } = {}) {
  const token = localStorage.getItem("medicare-token");
  const response = await fetch("/api" + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && token) {
      localStorage.removeItem("medicare-token");
      window.dispatchEvent(new Event("signout"));
    }
    throw new Error(
      data.message || data.error || "Request failed. Please try again.",
    );
  }
  if (blob) return response.blob();
  if (response.status === 204) return null;
  return response.json();
}
export function useGet(path, version = 0) {
  const [state, set] = useState({ pending: true });
  useEffect(() => {
    let alive = true;
    if (!path) {
      set({ pending: false, data: null });
      return;
    }
    set({ pending: true });
    api(path)
      .then((data) => alive && set({ data, pending: false }))
      .catch((e) => alive && set({ error: e.message, pending: false }));
    return () => {
      alive = false;
    };
  }, [path, version]);
  return state;
}
export function Result({ state, children }) {
  if (state.pending) return <Loading />;
  if (state.error) return <ErrorBox>{state.error}</ErrorBox>;
  return children(state.data);
}
export function useAction(done) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function act(fn) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fn();
      done?.(r);
      return r;
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, act };
}
export function values(e) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
export function Primary({ busy, children, ...rest }) {
  return (
    <button className="primary" disabled={busy} {...rest}>
      {busy ? <LoaderCircle size={18} className="spin" /> : null}
      {children}
    </button>
  );
}
export function FlowArt() {
  return (
    <div className="art" aria-hidden="true">
      <div className="orbit orbit1" />
      <div className="orbit orbit2" />
      <div className="orbit orbit3" />
      <div className="orbit orbit4" />
      <div className="art-cross" />
      <div className="art-pulse">
        <HeartPulse size={32} strokeWidth={1.6} />
      </div>
    </div>
  );
}
