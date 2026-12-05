import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LogOut,
  Menu,
  X,
  Bell,
  CalendarDays,
  ChevronRight,
  PanelLeft,
} from "lucide-react";
import {
  icons,
  logo,
  words,
  Avatar,
  Loading,
  api,
  Modal,
  Badge,
  useGet,
  Result,
} from "./ui";
import { Auth } from "./auth";
import { Dashboard } from "./dashboard";
import { Doctors, Appointments, Prescriptions } from "./care";
import { Pharmacy, Orders, Labs } from "./services";
import { Profile, People } from "./account";
import "./style.css";
const nav = {
  PATIENT: [
    "Overview",
    "Doctors",
    "Appointments",
    "Prescriptions",
    "Pharmacy",
    "Orders",
    "Labs",
  ],
  DOCTOR: ["Overview", "Appointments", "Prescriptions", "Labs"],
  PHARMACIST: ["Overview", "Pharmacy", "Orders", "Prescriptions"],
  ADMIN: [
    "Overview",
    "Doctors",
    "Appointments",
    "Prescriptions",
    "Pharmacy",
    "Orders",
    "Labs",
    "People",
  ],
};
const names = {
  Overview: "Overview",
  Doctors: "Find a doctor",
  Appointments: "Appointments",
  Prescriptions: "Prescriptions",
  Pharmacy: "Pharmacy",
  Orders: "Medicine orders",
  Labs: "Lab tests",
  People: "People",
  Profile: "Profile & settings",
};
const intro = {
  Doctors: "Search specialists and book a consultation.",
  Appointments: "View visits, manage bookings and track their status.",
  Prescriptions: "Review prescriptions and care instructions.",
  Pharmacy: "Browse the medicine catalogue and current stock.",
  Orders: "Track pharmacy orders and fulfilment.",
  Labs: "Book diagnostic tests and track your reports.",
  People: "Manage hospital accounts and profiles.",
  Profile: "Manage your profile and sign-in details.",
};
const pages = {
  Overview: Dashboard,
  Doctors,
  Appointments,
  Prescriptions,
  Pharmacy,
  Orders,
  Labs,
  People,
  Profile,
};
function route() {
  const path = decodeURIComponent(
    location.hash.replace(/^#\/?/, ""),
  ).toLowerCase();
  return path
    ? Object.keys(pages).find((x) => x.toLowerCase() === path) || "Unknown"
    : "Overview";
}
function App() {
  const [user, setUser] = useState(null),
    [pending, setPending] = useState(!!localStorage.getItem("medicare-token")),
    [path, setPath] = useState(route),
    [ver, setVer] = useState(0),
    [menu, setMenu] = useState(false),
    [bell, setBell] = useState(false),
    [message, setMessage] = useState(""),
    [cart, setCart] = useState({ items: [] }),
    [visit, setVisit] = useState(null),
    [network, setNetwork] = useState("");
  const timer = useRef(null);
  const activity = useGet(user ? "/dashboard" : null, ver);
  async function reloadUser() {
    try {
      setUser(await api("/me"));
      setNetwork("");
    } catch (e) {
      if (localStorage.getItem("medicare-token")) setNetwork(e.message);
    } finally {
      setPending(false);
    }
  }
  function logout() {
    localStorage.removeItem("medicare-token");
    setUser(null);
    setCart({ items: [] });
    setMenu(false);
    setBell(false);
    setVisit(null);
    setMessage("");
    location.hash = "";
    setNetwork("");
  }
  useEffect(() => {
    if (localStorage.getItem("medicare-token")) reloadUser();
    const change = () => {
      setPath(route());
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("signout", logout);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("signout", logout);
      clearTimeout(timer.current);
    };
  }, []);
  function go(page, record) {
    setVisit(record || null);
    location.hash = "/" + page.toLowerCase();
    setPath(page);
    setMenu(false);
  }
  function notify(msg) {
    setMessage(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 4500);
  }
  if (pending) return <Loading />;
  if (network && !user)
    return (
      <main className="panel">
        <p>{network}</p>
        <button onClick={reloadUser}>Retry</button>
        <button onClick={logout}>Sign out</button>
      </main>
    );
  if (!user)
    return (
      <Auth
        onLogin={(u) => {
          setUser(u);
          go("Overview");
        }}
      />
    );
  const role = user.role,
    items = nav[role] || [],
    allowed = [...items, "Profile"].includes(path),
    Page = allowed ? pages[path] : null;
  const ctx = {
    user,
    activity,
    role,
    ver,
    cart,
    setCart,
    reloadUser,
    visit,
    go,
    notify,
    refresh: (m) => {
      setVer((v) => v + 1);
      if (m) notify(m);
    },
    orderRx: (rx) => {
      setCart({
        prescription_id: rx.id,
        items: rx.items.map((i) => ({
          medicine_id: i.medicine_id,
          name: i.name,
          qty: Number(i.quantity),
          price: i.price,
        })),
      });
      go("Pharmacy");
      notify("Prescription added to cart. Open the cart to check out.");
    },
  };
  return (
    <div className="shell">
      {menu && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "sidebar shown" : "sidebar"}>
        {logo()}
        <div className="workspace">
          <span className="live-dot" />
          {words(role)} workspace
        </div>
        <nav aria-label="Workspace navigation">
          {items.map((p) => {
            const I = icons[p];
            return (
              <a
                key={p}
                href={"#/" + p.toLowerCase()}
                onClick={() => setVisit(null)}
                className={path === p ? "active" : ""}
              >
                <I size={18} />
                {names[p]}
              </a>
            );
          })}
        </nav>
        <footer>
          <a href="#/profile" className={path === "Profile" ? "active" : ""}>
            <icons.Profile size={18} />
            Profile & settings
          </a>
          <button onClick={logout}>
            <LogOut size={18} />
            Sign out
          </button>
        </footer>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div>
            <button
              className="icon hamburger"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{names[path] || "Page"}</strong>
          </div>
          <div>
            <button
              className="icon"
              aria-label="View notifications"
              onClick={() => setBell(true)}
            >
              <Bell size={19} />
              {activity.data?.updates && (
                <span>
                  {activity.data.updates.reduce((sum, m) => sum + m.value, 0)}
                </span>
              )}
            </button>
            <button className="profile-chip" onClick={() => go("Profile")}>
              <Avatar name={user.name} />
              <span>{user.name}</span>
            </button>
          </div>
        </header>
        <main className="content">
          <p className="eyebrow">
            <span className="rule" />
            {words(role).toUpperCase()} WORKSPACE
          </p>
          <div className="pageheading">
            <div>
              <h1>
                {path === "Overview"
                  ? role === "PATIENT"
                    ? "Hello, " + user.name.split(" ")[0]
                    : role === "ADMIN"
                      ? "Hospital overview"
                      : role === "DOCTOR"
                        ? "Clinic overview"
                        : "Pharmacy overview"
                  : names[path] || "Page unavailable"}
              </h1>
              <p className="sub">
                {path === "Overview"
                  ? role === "PATIENT"
                    ? "Your appointments, medicines and reports at a glance."
                    : "A live view of your hospital workspace."
                  : intro[path]}
              </p>
            </div>
            <span className="today">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString("en-IN", {
                timeZone: "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </div>
          {Page ? (
            <Page
              key={path}
              ctx={ctx}
              start={role === "DOCTOR" ? "today" : ""}
            />
          ) : (
            <section className="panel">
              <p>{path === "Unknown" ? "404 · Page not found." : "This page is unavailable in your workspace."}</p>
              <button onClick={() => go("Overview")}>Return to overview</button>
            </section>
          )}
        </main>
      </div>
      {message && (
        <div className="toast" role="status">
          {message}
          <button onClick={() => setMessage("")} aria-label="Dismiss message">
            <X size={15} />
          </button>
        </div>
      )}
      {bell && <Notifications close={() => setBell(false)} state={activity} />}
    </div>
  );
}
function Notifications({ close, state }) {
  return (
    <Modal title="Workspace updates" close={close}>
      <Result state={state}>
        {(d) =>
          (d.updates || []).map((m) => (
            <div className="row line" key={m.label}>
              <span>{m.label}</span>
              <strong>{m.value}</strong>
            </div>
          ))
        }
      </Result>
    </Modal>
  );
}
createRoot(document.getElementById("root")).render(<App />);
