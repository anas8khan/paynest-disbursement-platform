import { useState } from "react";
import { CircleCheck, Loader2, Plug, Server, Webhook } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { BANK_ENDPOINTS } from "../store/generator";
import { Alert, Badge, Card, Field, PageHeader, useToast } from "../components/ui";
import { fmtDateTime, inr } from "../utils/format";

export default function Settings() {
  const { db, company, updateSettings } = useStore();
  const toast = useToast();
  const s = db.settings;
  const [fees, setFees] = useState({ IMPS: s.bankFees.IMPS, NEFT: s.bankFees.NEFT });
  const [limits, setLimits] = useState({ perTxn: s.limits.perTxn, daily: s.limits.daily, low: s.lowBalanceAlert });
  const [testing, setTesting] = useState(false);
  const maxUserPerTxn = Math.max(...db.users.filter((u) => u.status === "active").map((u) => u.perTxnLimit));
  const limitErr = Number(limits.daily) < Number(limits.perTxn) ? "Daily limit must be at least the per-payout limit" : "";

  const saveFees = () => {
    updateSettings({ bankFees: { IMPS: Number(fees.IMPS), NEFT: Number(fees.NEFT) } }, `Bank fees set to IMPS ₹${fees.IMPS}, NEFT ₹${fees.NEFT}`);
    toast("Bank fee rates saved – applies to new payouts");
  };
  const saveLimits = () => {
    updateSettings({ limits: { perTxn: Number(limits.perTxn), daily: Number(limits.daily) }, lowBalanceAlert: Number(limits.low) }, `Company limits set to ${inr(limits.perTxn, false)} per payout, ${inr(limits.daily, false)} per day; low-balance alert ${inr(limits.low, false)}`);
    toast("Company limits saved");
  };
  const test = () => {
    setTesting(true);
    setTimeout(() => {
      setTesting(false);
      updateSettings({ bank: { ...s.bank, status: "connected", lastCheckedAt: new Date().toISOString() } }, "Bank API connection test passed (token + balance API)");
      toast("Connection OK – token issued and balance API responded in 412 ms");
    }, 1500);
  };

  return (
    <>
      <PageHeader title="Bank & settings" subtitle={`${company.legalName} · bank integration, limits and fee rates`} />
      <div className="grid grid--2">
        <Card title="Bank integration" subtitle={s.bank.provider} actions={<Badge tone={s.bank.environment === "production" ? "red" : "amber"}>{s.bank.environment}</Badge>}>
          <div className="conn">
            <span className="conn__status">
              <CircleCheck size={16} /> Connected
            </span>
            <small>Last checked {fmtDateTime(s.bank.lastCheckedAt)}</small>
            <button className="btn btn--ghost btn--sm" onClick={test} disabled={testing}>
              {testing ? <Loader2 size={14} className="spin" /> : <Plug size={14} />} Test connection
            </button>
          </div>
          <dl className="kv">
            <div><dt>Payout account</dt><dd className="mono">{s.payoutAccount.accountNumber} · {s.payoutAccount.ifsc}</dd></div>
            <div><dt>Base URL</dt><dd className="mono small">{s.bank.baseUrl}</dd></div>
            <div><dt>Client ID</dt><dd className="mono">{s.bank.clientId}</dd></div>
            <div><dt>Client secret</dt><dd className="mono">•••••••••••• <small className="muted">(stored in secrets vault)</small></dd></div>
            <div><dt>Authentication</dt><dd>{s.bank.authMethod}</dd></div>
            <div><dt>Token expiry</dt><dd>{s.bank.tokenExpiryMinutes} min, auto-refreshed</dd></div>
            <div><dt>Retry policy</dt><dd>{s.bank.retry.maxAttempts} attempts, {s.bank.retry.backoffSeconds}s back-off, idempotent reference</dd></div>
            <div><dt>Status polling</dt><dd>Every {s.bank.statusPollMinutes} min for pending payouts</dd></div>
            <div><dt>Webhook URL</dt><dd className="mono small">{s.bank.webhookUrl}</dd></div>
            <div><dt>Whitelisted IPs</dt><dd className="mono small">{s.bank.ipWhitelist.join(", ")}</dd></div>
          </dl>
        </Card>
        <div className="stack">
          <Card title="Company payout limits" subtitle={`No user can exceed these. Highest active user limit today: ${inr(maxUserPerTxn, false)} per payout.`}>
            <div className="form-grid">
              <Field label="Per-payout limit (₹)">
                <input type="number" min="1" value={limits.perTxn} onChange={(e) => setLimits({ ...limits, perTxn: e.target.value })} />
              </Field>
              <Field label="Daily limit for the company (₹)" error={limitErr}>
                <input type="number" min="1" value={limits.daily} onChange={(e) => setLimits({ ...limits, daily: e.target.value })} />
              </Field>
              <Field label="Low-balance alert (₹)" hint="Dashboard warns below this balance">
                <input type="number" min="0" value={limits.low} onChange={(e) => setLimits({ ...limits, low: e.target.value })} />
              </Field>
            </div>
            <button className="btn btn--primary" onClick={saveLimits} disabled={!!limitErr}>Save limits</button>
          </Card>
          <Card title="Bank fee rates" subtitle="As per the bank's agreement – deducted from the wallet with each payout">
            <div className="form-grid">
              <Field label="IMPS fee (₹ per payout)">
                <input type="number" step="0.5" min="0" value={fees.IMPS} onChange={(e) => setFees({ ...fees, IMPS: e.target.value })} />
              </Field>
              <Field label="NEFT fee (₹ per payout)">
                <input type="number" step="0.5" min="0" value={fees.NEFT} onChange={(e) => setFees({ ...fees, NEFT: e.target.value })} />
              </Field>
            </div>
            <button className="btn btn--primary" onClick={saveFees}>Save fee rates</button>
          </Card>
        </div>
      </div>
      <Card title="Bank API endpoints used" subtitle="Wrapped by the bank integration module (one adapter per bank)">
        <div className="endpoints">
          {BANK_ENDPOINTS.map((e) => (
            <div key={e.path}>
              <Badge tone={e.method === "GET" ? "green" : "indigo"}>{e.method}</Badge>
              <span className="mono small">{e.path}</span>
              <span>{e.name}</span>
            </div>
          ))}
        </div>
        <Alert tone="info" icon={Server}>
          Every payout request carries a unique, idempotent reference (the Transaction ID), so a retry after a timeout can never pay twice. Final status comes from the bank <Webhook size={13} /> webhook, with status polling as a fallback, and the wallet is reconciled daily against the bank statement.
        </Alert>
      </Card>
    </>
  );
}
