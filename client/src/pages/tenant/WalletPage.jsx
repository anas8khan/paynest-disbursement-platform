import { useMemo, useState } from "react";
import { Copy, HandCoins, Landmark, Wallet } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Card, DataTable, DateRange, ExportMenu, Field, Modal, PageHeader, StatCard, StatusBadge, Tabs, inRange, presetRange, useToast } from "../../components/ui";
import { dayKey, fmtDate, fmtDateTime, inr } from "../../utils/format";

const TYPE_LABEL = { DEPOSIT: "Deposit", PAYOUT: "Payout", BANK_FEE: "Bank fee", PLATFORM_FEE: "Platform fee", REFUND: "Refund" };

export default function WalletPage() {
  const { db, user, company, balances, submitDeposit, userById } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState("ledger");
  const [range, setRange] = useState(() => presetRange(6));
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ amount: "", utr: "", mode: "NEFT", depositDate: dayKey(new Date()) });
  const balance = balances[company.id] || 0;
  const acct = db.settings.ownerAccount;

  // Ledger with running balance (oldest → newest), then shown newest first.
  const ledger = useMemo(() => {
    let run = 0;
    return db.ledger
      .filter((e) => e.companyId === company.id)
      .map((e) => ({ ...e, balance: (run = Math.round((run + e.amount) * 100) / 100) }))
      .filter((e) => inRange(e.at, range))
      .reverse();
  }, [db.ledger, company.id, range]);
  const deposits = db.deposits.filter((d) => d.companyId === company.id);
  const credits = ledger.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const debits = ledger.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0);

  const valid = Number(f.amount) >= 1000 && f.utr.trim().length >= 10;
  const submit = () => {
    submitDeposit({ amount: Number(f.amount), utr: f.utr.trim().toUpperCase(), mode: f.mode, depositDate: f.depositDate });
    toast("Deposit submitted – it will be credited after verification");
    setOpen(false);
    setF({ amount: "", utr: "", mode: "NEFT", depositDate: dayKey(new Date()) });
    setTab("deposits");
  };
  const copy = (v) => navigator.clipboard?.writeText(v).then(() => toast("Copied"));

  const ledgerCols = [
    { key: "at", label: "Date & time", format: "datetime", get: (e) => e.at, render: (e) => <span className="nowrap">{fmtDateTime(e.at)}</span> },
    { key: "type", label: "Type", get: (e) => TYPE_LABEL[e.type] },
    { key: "narration", label: "Narration", get: (e) => e.narration },
    { key: "ref", label: "Reference", get: (e) => e.ref, render: (e) => <span className="mono small">{e.ref}</span> },
    { key: "credit", label: "Credit", align: "right", format: "inr", get: (e) => (e.amount > 0 ? e.amount : ""), render: (e) => (e.amount > 0 ? <span className="pos">{inr(e.amount)}</span> : "") },
    { key: "debit", label: "Debit", align: "right", format: "inr", get: (e) => (e.amount < 0 ? -e.amount : ""), render: (e) => (e.amount < 0 ? <span className="neg">{inr(-e.amount)}</span> : "") },
    { key: "balance", label: "Balance", align: "right", format: "inr", get: (e) => e.balance, render: (e) => inr(e.balance) },
  ];

  return (
    <>
      <PageHeader
        title="Wallet"
        subtitle="Prepaid balance held with PayNest. Every movement is recorded in the ledger."
        actions={
          user.role === "company_admin" && (
            <button className="btn btn--primary" onClick={() => setOpen(true)}>
              <HandCoins size={16} /> Add funds
            </button>
          )
        }
      />
      <div className="grid grid--1-2">
        <div className="wallet-card">
          <span>
            <Wallet size={16} /> Available balance
          </span>
          <strong>{inr(balance)}</strong>
          <small>{company.legalName}</small>
          <div className="wallet-card__row">
            <span>Credits in period <b>{inr(credits, false)}</b></span>
            <span>Debits in period <b>{inr(-debits, false)}</b></span>
          </div>
        </div>
        <Card title="How to add funds" subtitle="Transfer to the PayNest pooled payout account, then submit the UTR">
          <div className="bank-details">
            {[
              ["Account name", acct.name],
              ["Bank", acct.bank],
              ["Account number", acct.accountNumber],
              ["IFSC", acct.ifsc],
              ["Branch", acct.branch],
            ].map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <b className={k === "Account number" || k === "IFSC" ? "mono" : ""}>{v}</b>
                {(k === "Account number" || k === "IFSC") && (
                  <button className="icon-btn" onClick={() => copy(v)} aria-label={`Copy ${k}`}>
                    <Copy size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="muted small">The Super Admin matches your UTR with the bank statement and credits the wallet – usually within 30 minutes during banking hours.</p>
        </Card>
      </div>

      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "ledger", label: "Ledger" }, { value: "deposits", label: "Deposits", count: deposits.filter((d) => d.status === "pending").length || undefined }]} />
          {tab === "ledger" && (
            <>
              <DateRange value={range} onChange={setRange} />
              <ExportMenu columns={ledgerCols} rows={ledger} filename={`wallet-ledger-${range.from}-to-${range.to}`} title="Wallet ledger" subtitle={`${company.legalName} · ${range.from} to ${range.to}`} />
            </>
          )}
        </div>
        {tab === "ledger" ? (
          <DataTable rows={ledger} columns={ledgerCols} pageSize={15} />
        ) : (
          <DataTable
            rows={deposits}
            columns={[
              { key: "id", label: "Reference", render: (d) => <span className="mono">{d.id}</span> },
              { key: "amount", label: "Amount", align: "right", render: (d) => inr(d.amount, false) },
              { key: "mode", label: "Mode", render: (d) => d.mode },
              { key: "utr", label: "UTR", render: (d) => <span className="mono small">{d.utr}</span> },
              { key: "date", label: "Deposit date", render: (d) => fmtDate(d.depositDate) },
              { key: "by", label: "Submitted by", render: (d) => userById(d.submittedBy)?.name },
              { key: "status", label: "Status", render: (d) => <StatusBadge status={d.status} /> },
              { key: "note", label: "Note", render: (d) => <span className="muted">{d.note || "—"}</span> },
            ]}
          />
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add funds to wallet"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn--primary" disabled={!valid} onClick={submit}>
              <Landmark size={16} /> Submit for verification
            </button>
          </>
        }
      >
        <Alert tone="info">
          First transfer the money from your company bank account to <b>{acct.name}</b>, A/c <span className="mono">{acct.accountNumber}</span>, IFSC <span className="mono">{acct.ifsc}</span>. Then enter the details below.
        </Alert>
        <div className="form-grid">
          <Field label="Amount transferred (₹)" required hint="Minimum ₹1,000">
            <input type="number" min="1000" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
          <Field label="Transfer mode" required>
            <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
              <option>NEFT</option>
              <option>RTGS</option>
              <option>IMPS</option>
            </select>
          </Field>
          <Field label="UTR / bank reference" required hint="From your bank's transfer confirmation">
            <input value={f.utr} onChange={(e) => setF({ ...f, utr: e.target.value })} className="mono" maxLength={22} />
          </Field>
          <Field label="Transfer date" required>
            <input type="date" value={f.depositDate} max={dayKey(new Date())} onChange={(e) => setF({ ...f, depositDate: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
