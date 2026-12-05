import React, { useState } from "react";
import {
  ArrowUpRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Stethoscope,
  UserRound,
  Pill,
  Shield,
  Activity,
} from "lucide-react";
import {
  roles,
  logo,
  FlowArt,
  Field,
  api,
  useAction,
  values,
  ErrorBox,
  Primary,
} from "./ui";
const demo = {
  Patient: ["priya", "patient123"],
  Doctor: ["dr.rao", "doctor123"],
  Pharmacist: ["pharma", "pharma123"],
  Admin: ["admin", "admin123"],
};
const roleIcons = {
  Patient: UserRound,
  Doctor: Stethoscope,
  Pharmacist: Pill,
  Admin: Shield,
};
export function Auth({ onLogin }) {
  const [register, setRegister] = useState(false),
    [role, setRole] = useState("Patient"),
    [visible, setVisible] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const { busy, error, act } = useAction();
  function select(r) {
    setRole(r);
    setEmail("");
    setPassword("");
  }
  function submit(e) {
    const entry = values(e);
    act(async () => {
      const r = await api(register ? "/register" : "/login", {
        method: "POST",
        body: register
          ? { name: entry.name, phone: entry.phone, email, password }
          : { email, password, role: role.toUpperCase() },
      });
      localStorage.setItem("medicare-token", r.token);
      onLogin(r.user);
    });
  }
  return (
    <main className="login">
      <section className="cover">
        {logo()}
        <div className="cover-copy">
          <p className="eyebrow">
            <span className="rule" />
            HOSPITAL & PHARMACY
          </p>
          <h1>
            Connected
            <br />
            <em>care.</em>
          </h1>
          <p>
            Appointments, prescriptions and pharmacy services in one hospital
            workspace.
          </p>
        </div>
        <FlowArt />
        <span className="cover-footer">
          <Activity size={18} /> MediCare hospital system
        </span>
      </section>
      <section className="signin">
        <div className="authwrap">
          <div className="login-symbol">
            <ShieldCheck size={25} />
          </div>
          <h1>{register ? "Create an account" : "Welcome back"}</h1>
          <p className="sub">
            {register
              ? "Register for your patient workspace."
              : "Choose your workspace and sign in to continue."}
          </p>
          {!register && (
            <div className="rolegrid" aria-label="Select your role">
              {roles.map((r) => {
                let Icon = roleIcons[r];
                return (
                  <button
                    key={r}
                    className={role === r ? "selected" : ""}
                    onClick={() => select(r)}
                    aria-pressed={role === r}
                  >
                    <Icon size={18} />
                    {r}
                  </button>
                );
              })}
            </div>
          )}
          <form onSubmit={submit}>
            {register && (
              <>
                <Field label="Full name" name="name" required maxLength="120" />
                <Field
                  label="Phone"
                  name="phone"
                  type="tel"
                  pattern="[0-9]{10}"
                  title="Enter a 10-digit phone number"
                  required
                />
              </>
            )}
            <Field
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Field label="Password">
              <span className="password">
                <input
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  type={visible ? "text" : "password"}
                  placeholder="Enter your password"
                  minLength={register ? 6 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </Field>
            <ErrorBox>{error}</ErrorBox>
            {!register && (
              <details>
                <summary>Forgot password?</summary>
                <p>
                  For a seeded account, use the demo account button below to
                  fill in the login details. Password recovery for personal
                  accounts is unavailable in this evaluation.
                </p>
              </details>
            )}
            <Primary busy={busy}>
              {register ? "Create account" : "Sign in"}
            </Primary>
          </form>
          {!register && (
            <button
              className="demo"
              onClick={() => {
                setEmail(demo[role][0] + "@medicare.in");
                setPassword(demo[role][1]);
              }}
            >
              Use demo {role.toLowerCase()} account <ArrowUpRight size={15} />
            </button>
          )}
          <div className="auth-switch">
            {register ? "Already registered?" : "New patient?"}{" "}
            <button
              className="text"
              onClick={() => {
                setRegister(!register);
                select("Patient");
              }}
            >
              {register ? "Sign in" : "Create an account"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
