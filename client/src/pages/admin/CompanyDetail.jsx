import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowLeftRight, HandCoins, IndianRupee, Pencil, Percent, Wallet } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Badge, Card, DataTable, Field, Modal, PageHeader, StatCard, StatusBadge, useToast } from "../../components/ui";
import { ROLE_LABEL } from "../../components/Layout";
import { VolumeChart } from "../../components/Charts";
import { dailySeries, summarize } from "../../utils/reports";
import { dayKey, feeLabel, fmtDate, fmtDateTime, inr, num } from "../../utils/format";

export default function CompanyDetail() {
  const { id } = useParams();
  const { db, balances, updateCompany, recordDeposit } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const c = db.companies.find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [credit, setCredit] = useState(false);
  const [f, setF] = useState(null);
  const [dep, setDep] = useState({ amount: "", utr: "", mode: "RTGS" });

  const txns = useMemo(() => db.transactions.filter((t) => t.companyId === id), [db.transactions, id]);
  const series = useMemo(() => dailySeries(txns, 30), [txns]);
  if (!c) return <Alert tone="error">Company not found. <Link to="/admin/companies">Back to companies</Link></Alert>;
  const s = summarize(txns);
  const users = db.users.filter((u) => u.companyId === id && u.role !== "super_admin");

  const openEdit = () => {
    setF({ feeType: c.fee.type, feeValue: String(c.fee.value), perTxn: String(c.limits.perTxn), daily: String(c.limits.daily) });
    setEdit(true);
  };
  const saveEdit = () => {
    const fee = { type: f.feeType, value: Number(f.feeValue) };
    updateCompany(c.id, { fee, limits: { ...c.limits, perTxn: Number(f.perTxn), daily: Number(f.daily) } }, `${c.legalName}: fee ${fee.type === "percent" ? `${fee.value}%` : `₹${fee.value}`}, limits ${inr(f.perTxn, false)} / ${inr(f.daily, false)}`);
    toast("Fee and limits updated – applies to new payouts");
    setEdit(false);
  };
  const toggle = () => {
    const next = c.status === "active" ? "suspended" : "active";
    if (!window.confirm(`${next === "suspended" ? "Suspend" : "Reactivate"} ${c.legalName}? ${next === "suspended" ? "Its users will not be able to sign in or send payouts." : ""}`)) return;
    updateCompany(c.id, { status: next }, `${c.legalName} ${next === "suspended" ? "suspended" : "reactivated"}`);
    toast(`${c.name} ${next}`);
  };
  const saveCredit = () => {
    recordDeposit({ companyId: c.id, amount: Number(dep.amount), utr: dep.utr.trim().toUpperCase(), mode: dep.mode, depositDate: dayKey(new Date()) });
    toast(`${inr(dep.amount, false)} credited to ${c.name}`);
    setCredit(false);
    setDep({ amount: "", utr: "", mode: "RTGS" });
  };

  return (
    <>
      <button className="link-btn" onClick={() => navigate("/admin/companies")}>
        <ArrowLeft size={14} /> Companies
      </button>
      <PageHeader
        title={
          <>
            {c.name} <StatusBadge status={c.status} />
          </>
        }
        subtitle={`${c.legalName} · onboarded ${fmtDate(c.onboardedAt)}`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={() => setCredit(true)}>
              <HandCoins size={16} /> Credit wallet
            </button>
            {c.type === "tenant" && (
              <>
                <button className="btn btn--ghost" onClick={openEdit}>
                  <Pencil size={16} /> Fee & limits
                </button>
                <button className={`btn ${c.status === "active" ? "btn--danger" : "btn--primary"}`} onClick={toggle}>
                  {c.status === "active" ? "Suspend" : "Reactivate"}
                </button>
              </>
            )}
          </>
        }
      />
      <div className="stats">
        <StatCard icon={Wallet} label="Wallet balance" value={inr(balances[c.id] || 0)} />
        <StatCard icon={ArrowLeftRight} tone="cyan" label="Payouts (30 days)" value={num(s.count)} sub={`${s.successRate.toFixed(1)}% success`} />
        <StatCard icon={IndianRupee} tone="green" label="Volume (30 days)" value={inr(s.volume, false)} />
        <StatCard icon={Percent} tone="violet" label="Platform fees (30 days)" value={inr(s.platformFees)} sub={feeLabel(c)} />
      </div>
      <div className="grid grid--2-1">
        <Card title="Daily payout volume">
          <VolumeChart data={series} height={220} />
        </Card>
        <Card title="Company profile">
          <dl className="kv">
            <div><dt>PAN</dt><dd className="mono">{c.pan}</dd></div>
            <div><dt>GSTIN</dt><dd className="mono">{c.gstin || "—"}</dd></div>
            <div><dt>Address</dt><dd>{c.address || "—"}</dd></div>
            <div><dt>Contact</dt><dd>{c.contactName}<br /><small className="muted">{c.contactEmail}</small></dd></div>
            <div><dt>Platform fee</dt><dd>{feeLabel(c)}</dd></div>
            <div><dt>Limits</dt><dd>{inr(c.limits.perTxn, false)} / payout · {inr(c.limits.daily, false)} / day</dd></div>
            <div><dt>Payment modes</dt><dd>{c.limits.modes.join(", ")}</dd></div>
          </dl>
        </Card>
      </div>
      <Card title="Users" pad={false}>
        <DataTable
          rows={users}
          columns={[
            { key: "name", label: "Name", render: (u) => <span><strong>{u.name}</strong><small className="block muted">{u.email}</small></span> },
            { key: "role", label: "Role", render: (u) => <Badge tone={u.role === "company_admin" ? "violet" : "gray"}>{ROLE_LABEL[u.role]}</Badge> },
            { key: "lim", label: "Limits", render: (u) => `${inr(u.perTxnLimit, false)} / ${inr(u.dailyLimit, false)}` },
            { key: "mfa", label: "2FA", render: (u) => (u.mfa ? <Badge tone="green">On</Badge> : <Badge>Off</Badge>) },
            { key: "last", label: "Last login", render: (u) => (u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "—") },
            { key: "status", label: "Status", render: (u) => <StatusBadge status={u.status} /> },
          ]}
        />
      </Card>

      <Modal open={edit} onClose={() => setEdit(false)} title="Fee & limits" footer={<><button className="btn btn--ghost" onClick={() => setEdit(false)}>Cancel</button><button className="btn btn--primary" onClick={saveEdit} disabled={!f || f.feeValue === "" || Number(f.daily) < Number(f.perTxn)}>Save</button></>}>
        {f && (
          <div className="form-grid">
            <Field label="Fee type">
              <select value={f.feeType} onChange={(e) => setF({ ...f, feeType: e.target.value })}>
                <option value="percent">Percentage</option>
                <option value="fixed">Fixed per payout</option>
              </select>
            </Field>
            <Field label={f.feeType === "percent" ? "Fee (%)" : "Fee (₹)"}>
              <input type="number" step="0.01" min="0" value={f.feeValue} onChange={(e) => setF({ ...f, feeValue: e.target.value })} />
            </Field>
            <Field label="Per-payout limit (₹)">
              <input type="number" value={f.perTxn} onChange={(e) => setF({ ...f, perTxn: e.target.value })} />
            </Field>
            <Field label="Daily limit (₹)" error={Number(f.daily) < Number(f.perTxn) ? "Must be ≥ per-payout limit" : ""}>
              <input type="number" value={f.daily} onChange={(e) => setF({ ...f, daily: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>
      <Modal open={credit} onClose={() => setCredit(false)} title={`Credit ${c.name} wallet`} footer={<><button className="btn btn--ghost" onClick={() => setCredit(false)}>Cancel</button><button className="btn btn--primary" disabled={!(Number(dep.amount) > 0 && dep.utr.trim().length >= 10)} onClick={saveCredit}>Credit wallet</button></>}>
        <Alert tone="warning">Only credit after the money is visible in the PayNest bank account statement.</Alert>
        <div className="form-grid">
          <Field label="Amount received (₹)" required>
            <input type="number" min="1" value={dep.amount} onChange={(e) => setDep({ ...dep, amount: e.target.value })} />
          </Field>
          <Field label="Mode">
            <select value={dep.mode} onChange={(e) => setDep({ ...dep, mode: e.target.value })}>
              <option>RTGS</option>
              <option>NEFT</option>
              <option>IMPS</option>
            </select>
          </Field>
          <Field label="UTR from bank statement" required>
            <input value={dep.utr} onChange={(e) => setDep({ ...dep, utr: e.target.value })} className="mono" />
          </Field>
        </div>
      </Modal>
    </>
  );
}
