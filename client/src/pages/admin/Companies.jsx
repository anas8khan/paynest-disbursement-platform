import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Building2, ChevronRight, Search } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Badge, Card, DataTable, Field, Modal, PageHeader, StatusBadge, useToast } from "../../components/ui";
import { calcFees } from "../../utils/fees";
import { feeLabel, fmtDate, inr, num } from "../../utils/format";

const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EMPTY = { legalName: "", name: "", pan: "", gstin: "", address: "", contactPhone: "", feeType: "percent", feeValue: "0.6", perTxn: "200000", daily: "2000000", adminName: "", adminEmail: "" };

export function OnboardWizard({ open, onClose }) {
  const { db, createCompany } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [f, setF] = useState(EMPTY);
  const set = (k) => (e) => setF({ ...f, [k]: ["pan", "gstin"].includes(k) ? e.target.value.toUpperCase() : e.target.value });

  const errors = {
    pan: f.pan && !PAN_RE.test(f.pan) ? "Format: ABCDE1234F" : "",
    gstin: f.gstin && !GST_RE.test(f.gstin) ? "Format: 22ABCDE1234F1Z5" : "",
    feeValue: f.feeType === "percent" && (Number(f.feeValue) < 0 || Number(f.feeValue) > 5) ? "Between 0 and 5%" : Number(f.feeValue) < 0 ? "Must be positive" : "",
    daily: Number(f.daily) < Number(f.perTxn) ? "Must be at least the per-payout limit" : "",
    adminEmail: f.adminEmail && !/^\S+@\S+\.\S+$/.test(f.adminEmail) ? "Enter a valid email" : db.users.some((u) => u.email === f.adminEmail.trim().toLowerCase()) ? "Email already in use" : "",
  };
  const stepValid = [
    f.legalName.trim().length >= 3 && PAN_RE.test(f.pan) && (!f.gstin || GST_RE.test(f.gstin)),
    f.feeValue !== "" && !errors.feeValue && Number(f.perTxn) > 0 && !errors.daily,
    f.adminName.trim().length >= 3 && f.adminEmail && !errors.adminEmail,
  ];
  const fee = { type: f.feeType, value: Number(f.feeValue) };
  const example = calcFees({ type: "tenant", fee }, db.settings, 10000, "IMPS");

  const close = () => {
    setStep(0);
    setF(EMPTY);
    onClose();
  };
  const finish = () => {
    const id = createCompany({
      company: { legalName: f.legalName.trim(), name: f.name.trim() || f.legalName.trim().replace(/\s+(Pvt|Private|Ltd|Limited|LLP).*$/i, ""), pan: f.pan, gstin: f.gstin, address: f.address, contactName: f.adminName.trim(), contactEmail: f.adminEmail.trim().toLowerCase(), contactPhone: f.contactPhone, fee, limits: { perTxn: Number(f.perTxn), daily: Number(f.daily), modes: ["IMPS", "NEFT"] } },
      admin: { name: f.adminName.trim(), email: f.adminEmail.trim().toLowerCase() },
    });
    toast(`${f.legalName} onboarded – wallet created, invite sent to ${f.adminEmail}`);
    close();
    navigate(`/admin/companies/${id}`);
  };

  const STEPS = ["Company details", "Fees & limits", "Company admin"];
  return (
    <Modal
      open={open}
      onClose={close}
      title="Onboard a tenant company"
      width={680}
      footer={
        <>
          {step > 0 && <button className="btn btn--ghost" onClick={() => setStep(step - 1)}>Back</button>}
          <span className="spacer" />
          {step < 2 ? (
            <button className="btn btn--primary" disabled={!stepValid[step]} onClick={() => setStep(step + 1)}>
              Next <ChevronRight size={16} />
            </button>
          ) : (
            <button className="btn btn--primary" disabled={!stepValid[2]} onClick={finish}>
              <Building2 size={16} /> Create company
            </button>
          )}
        </>
      }
    >
      <ol className="stepper">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? "active" : i < step ? "done" : ""}>
            <span>{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <div className="form-grid">
          <Field label="Legal name" required>
            <input value={f.legalName} onChange={set("legalName")} placeholder="e.g. Sunrise Retail Pvt Ltd" autoFocus />
          </Field>
          <Field label="Display name" hint="Shown in the app; defaults to the legal name">
            <input value={f.name} onChange={set("name")} />
          </Field>
          <Field label="PAN" required error={errors.pan}>
            <input value={f.pan} onChange={set("pan")} maxLength={10} className="mono" />
          </Field>
          <Field label="GSTIN" error={errors.gstin}>
            <input value={f.gstin} onChange={set("gstin")} maxLength={15} className="mono" />
          </Field>
          <Field label="Registered address">
            <input value={f.address} onChange={set("address")} />
          </Field>
          <Field label="Contact phone">
            <input value={f.contactPhone} onChange={set("contactPhone")} />
          </Field>
        </div>
      )}
      {step === 1 && (
        <>
          <div className="form-grid">
            <Field label="Platform transaction fee type" required>
              <select value={f.feeType} onChange={(e) => setF({ ...f, feeType: e.target.value, feeValue: e.target.value === "percent" ? "0.6" : "10" })}>
                <option value="percent">Percentage of payout amount</option>
                <option value="fixed">Fixed amount per payout</option>
              </select>
            </Field>
            <Field label={f.feeType === "percent" ? "Fee (%)" : "Fee (₹ per payout)"} required error={errors.feeValue}>
              <input type="number" step="0.01" min="0" value={f.feeValue} onChange={set("feeValue")} />
            </Field>
            <Field label="Per-payout limit (₹)" required>
              <input type="number" min="1" value={f.perTxn} onChange={set("perTxn")} />
            </Field>
            <Field label="Daily payout limit (₹)" required error={errors.daily}>
              <input type="number" min="1" value={f.daily} onChange={set("daily")} />
            </Field>
          </div>
          <Alert tone="info" title="Example: ₹10,000 IMPS payout">
            Payout {inr(10000)} + bank fee {inr(example.bankFee)} + platform fee {inr(example.platformFee)} = <b>{inr(example.total)}</b> deducted from the wallet.
          </Alert>
        </>
      )}
      {step === 2 && (
        <>
          <div className="form-grid">
            <Field label="Admin full name" required>
              <input value={f.adminName} onChange={set("adminName")} />
            </Field>
            <Field label="Admin work email" required error={errors.adminEmail}>
              <input type="email" value={f.adminEmail} onChange={set("adminEmail")} />
            </Field>
          </div>
          <Alert tone="info">On creation: a wallet with ₹0 balance is opened, the Company Admin gets an invite email (2FA required) and the action is written to the audit log.</Alert>
        </>
      )}
    </Modal>
  );
}

export default function Companies() {
  const { db, balances } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const stats = useMemo(() => {
    const m = {};
    for (const t of db.transactions) {
      if (t.status !== "SUCCESS") continue;
      m[t.companyId] ||= { count: 0, volume: 0, fees: 0 };
      m[t.companyId].count++;
      m[t.companyId].volume += t.amount;
      m[t.companyId].fees += t.platformFee;
    }
    return m;
  }, [db.transactions]);
  const rows = db.companies.filter((c) => !q || `${c.name} ${c.legalName} ${c.pan}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Companies" subtitle={`${db.companies.filter((c) => c.type === "tenant").length} tenant companies + platform owner`} actions={<button className="btn btn--primary" onClick={() => setParams({ new: "1" })}><Building2 size={16} /> Onboard company</button>} />
      <Card pad={false}>
        <div className="toolbar">
          <span className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company or PAN" />
          </span>
        </div>
        <DataTable
          rows={rows}
          onRowClick={(c) => navigate(`/admin/companies/${c.id}`)}
          columns={[
            { key: "name", label: "Company", render: (c) => <span><strong>{c.name}</strong>{c.type === "owner" && <> <Badge tone="violet">Owner</Badge></>}<small className="block muted">{c.legalName} · {c.pan}</small></span> },
            { key: "fee", label: "Platform fee", render: (c) => feeLabel(c) },
            { key: "wallet", label: "Wallet", align: "right", render: (c) => inr(balances[c.id] || 0, false) },
            { key: "count", label: "Payouts (30d)", align: "right", render: (c) => num(stats[c.id]?.count || 0) },
            { key: "volume", label: "Volume (30d)", align: "right", render: (c) => inr(stats[c.id]?.volume || 0, false) },
            { key: "rev", label: "Fees earned (30d)", align: "right", render: (c) => inr(stats[c.id]?.fees || 0) },
            { key: "since", label: "Onboarded", render: (c) => fmtDate(c.onboardedAt) },
            { key: "status", label: "Status", render: (c) => <StatusBadge status={c.status} /> },
          ]}
        />
      </Card>
      <OnboardWizard open={params.get("new") === "1"} onClose={() => setParams({}, { replace: true })} />
    </>
  );
}
