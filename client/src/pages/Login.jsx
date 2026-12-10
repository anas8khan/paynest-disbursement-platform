import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, KeyRound, Lock, Mail, ShieldCheck, UserCog, Users } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { DEMO_OTP, DEMO_PASSWORD } from "../store/generator";
import { Alert, Logo } from "../components/ui";

const DEMO_ACCOUNTS = [
  { email: "superadmin@paynest.in", role: "Super Admin", who: "Platform owner – PayNest", icon: ShieldCheck, note: "2FA" },
  { email: "rohit@sharmalogistics.in", role: "Company Admin", who: "Sharma Logistics", icon: UserCog, note: "2FA" },
  { email: "neha@sharmalogistics.in", role: "Company User", who: "Sharma Logistics · ₹1L/txn limit", icon: Users },
  { email: "kavita@greenleafagro.in", role: "Company Admin", who: "GreenLeaf Agro Foods", icon: Building2 },
];

export default function Login() {
  const { login, completeLogin } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");

  const finish = (u) => {
    completeLogin(u.id);
    navigate(u.role === "super_admin" ? "/admin" : "/app", { replace: true });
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
    if (otp.trim() !== DEMO_OTP) return setError("Incorrect code. For this demo the code is " + DEMO_OTP + ".");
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
          <h1>Bank payouts for every company, from one secure platform.</h1>
          <p>Multi-tenant IMPS / NEFT disbursements with prepaid wallets, beneficiary verification, transparent fees and real-time reconciliation.</p>
          <ul className="login__points">
            <li>Prepaid wallet per company, credited after deposit verification</li>
            <li>Payout limits per user, per transaction and per day</li>
            <li>Bank fee and platform fee tracked separately</li>
            <li>Daily billing, CSV / Excel / PDF exports and full audit trail</li>
          </ul>
        </div>
        <small>Clickable prototype · all data is fictional · no real money moves</small>
      </section>

      <section className="login__panel">
        <div className="login__card">
          {!pending ? (
            <form onSubmit={submit} noValidate>
              <h2>Sign in</h2>
              <p className="muted">Use your registered work email.</p>
              {error && <Alert tone="error">{error}</Alert>}
              <label className="field">
                <span className="field__label">Email</span>
                <span className="input-icon">
                  <Mail size={16} />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.in" autoComplete="username" required />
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
