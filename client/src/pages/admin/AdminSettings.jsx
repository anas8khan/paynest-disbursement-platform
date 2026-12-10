import { useState } from "react";
import { CircleCheck, Loader2, Plug, Server, Webhook } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { BANK_ENDPOINTS } from "../../store/generator";
import { Alert, Badge, Card, Field, PageHeader, useToast } from "../../components/ui";
import { fmtDateTime, inr } from "../../utils/format";

export default function AdminSettings() {
  const { db, updateSettings } = useStore();
  const toast = useToast();
  const s = db.settings;
  const [fees, setFees] = useState({ IMPS: s.bankFees.IMPS, NEFT: s.bankFees.NEFT });
  const [testing, setTesting] = useState(false);

  const saveFees = () => {
    updateSettings({ bankFees: { IMPS: Number(fees.IMPS), NEFT: Number(fees.NEFT) } }, `Bank fees set to IMPS ₹${fees.IMPS}, NEFT ₹${fees.NEFT}`);
    toast("Bank fee rates saved – applies to new payouts");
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
      <PageHeader title="Bank & settings" subtitle="Bank integration, fee rates and platform configuration" />
      <div className="grid grid--2">
        <Card
          title="Bank integration"
          subtitle={s.bank.provider}
          actions={<Badge tone={s.bank.environment === "production" ? "red" : "amber"}>{s.bank.environment}</Badge>}
        >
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
          <Card title="Bank fee rates" subtitle="Charged by the bank per payout and deducted from the tenant wallet">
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
          <Card title="Pooled payout account" subtitle="Tenants deposit here; all payouts are debited from here">
            <dl className="kv">
              <div><dt>Account name</dt><dd>{s.ownerAccount.name}</dd></div>
              <div><dt>Bank</dt><dd>{s.ownerAccount.bank}</dd></div>
              <div><dt>Account / IFSC</dt><dd className="mono">{s.ownerAccount.accountNumber} · {s.ownerAccount.ifsc}</dd></div>
              <div><dt>Mode limits</dt><dd>IMPS up to {inr(s.modeLimits.IMPS, false)} · NEFT no upper limit</dd></div>
            </dl>
          </Card>
        </div>
      </div>
      <Card title="Bank API endpoints" subtitle="Wrapped by the Bank Integration Service (adapter pattern – one adapter per bank)">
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
          Every payout request carries a unique, idempotent reference (the Transaction ID), so a retry after a timeout can never pay twice. Final status comes from the bank <Webhook size={13} /> webhook, with status polling as a fallback, and is reconciled daily against the bank's settlement file.
        </Alert>
      </Card>
    </>
  );
}
