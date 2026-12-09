import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, UserCog, UserRound, UserX } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { DEMO_OTP, DEMO_PASSWORD } from "../store/generator";
import { Alert, Logo } from "../components/ui";

const DEMO_ACCOUNTS = [
  { email: "rohit@sharmalogistics.in", role: "Admin", who: "Rohit Sharma · Director", icon: ShieldCheck, note: "2FA" },
  { email: "priya@sharmalogistics.in", role: "Admin", who: "Priya Nair · Finance Manager", icon: UserCog, note: "2FA" },
  { email: "neha@sharmalogistics.in", role: "User", who: "Neha · ₹1L per payout, ₹10L / day", icon: UserRound },
  { email: "imran@sharmalogistics.in", role: "User (restricted)", who: "Imran · ₹50K per payout, can't add beneficiaries", icon: UserX },
];

export default function Login() {
  const { db, login, completeLogin } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");

  const finish = (u) => {
    completeLogin(u.id);
    navigate("/", { replace: true });
  };
  const submit = (e) => {
    e.preventDefault();
    setError("");
    const r = login(email, password);
    if (!r.ok) return setError(r.error);
    if (r.needsOtp) {
      setPending(r.user);
      setOtp("");
    } else finish(r.user);
  };
  const verifyOtp = (e) => {
    e.preventDefault();
    if (otp.trim() !== DEMO_OTP) return setError(`Incorrect code. For this demo the code is ${DEMO_OTP}.`);
    finish(pending);
  };
  const quick = (acc) => {
    setEmail(acc.email);
    setPassword(DEMO_PASSWORD);
    setError("");
    setPending(null);
  };

  return (
    <div className="login">
      <section className="login__hero">
        <Logo light />
        <div>
          <span className="login__company">{db.company.legalName}</span>
          <h1>Pay drivers, vendors and staff straight to their bank accounts.</h1>
          <p>One secure place for your team to send IMPS / NEFT payouts – with spending limits for every user, instant bank references and complete records.</p>
          <ul className="login__points">
            <li>Payout wallet funded by Admins, with a full ledger</li>
            <li>Per-user limits per payout and per day</li>
            <li>Every payout tracked with status and bank UTR</li>
            <li>Reports, CSV / Excel / PDF exports and a complete audit trail</li>
          </ul>
        </div>
        <small>Clickable prototype · all data is fictional · no real money moves</small>
      </section>

      <section className="login__panel">
        <div className="login__card">
          {!pending ? (
            <form onSubmit={submit} noValidate>
              <h2>Sign in</h2>
              <p className="muted">Use your company email.</p>
              {error && <Alert tone="error">{error}</Alert>}
              <label className="field">
                <span className="field__label">Email</span>
                <span className="input-icon">
                  <Mail size={16} />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@sharmalogistics.in" autoComplete="username" required />
                </span>
              </label>
              <label className="field">
                <span className="field__label">Password</span>
                <span className="input-icon">
                  <Lock size={16} />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
                </span>
              </label>
              <button className="btn btn--primary btn--block" type="submit">
                Sign in
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtp}>
              <button type="button" className="link-btn" onClick={() => setPending(null)}>
                <ArrowLeft size={14} /> Back
              </button>
              <h2>Two-factor authentication</h2>
              <p className="muted">Enter the 6-digit code from your authenticator app for {pending.email}.</p>
              {error && <Alert tone="error">{error}</Alert>}
              <label className="field">
                <span className="field__label">Verification code</span>
                <span className="input-icon">
                  <KeyRound size={16} />
                  <input inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="000000" autoFocus className="otp" />
                </span>
                <span className="field__hint">Demo code: {DEMO_OTP}</span>
              </label>
              <button className="btn btn--primary btn--block" type="submit">
                Verify & continue
              </button>
            </form>
          )}
        </div>

        <div className="demo-accounts">
          <h3>Demo accounts</h3>
          <p className="muted">
            Click to fill · password <code>{DEMO_PASSWORD}</code> · 2FA code <code>{DEMO_OTP}</code>
          </p>
          <div className="demo-accounts__grid">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" className={`demo-account${email === a.email ? " active" : ""}`} onClick={() => quick(a)}>
                <a.icon size={18} />
                <span>
                  <strong>
                    {a.role}
                    {a.note && <em>{a.note}</em>}
                  </strong>
                  <small>{a.who}</small>
                  <small className="mono">{a.email}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
