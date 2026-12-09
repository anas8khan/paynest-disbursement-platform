import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, HandCoins, Wallet } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Alert, Card, DataTable, DateRange, ExportMenu, Field, Modal, PageHeader, Tabs, inRange, presetRange, useToast } from "../components/ui";
import { dayKey, fmtDate, fmtDateTime, inr } from "../utils/format";

const TYPE_LABEL = { DEPOSIT: "Funds added", PAYOUT: "Payout", BANK_FEE: "Bank fee", REFUND: "Refund" };
const EMPTY = () => ({ amount: "", utr: "", mode: "RTGS", transferDate: dayKey(new Date()), source: "Main operating account – HDFC Bank ****4417" });

export default function WalletPage() {
  const { db, company, balance, isAdmin, addFunds, userById } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState("ledger");
  const [range, setRange] = useState(() => presetRange(6));
  const [f, setF] = useState(EMPTY);
  const open = isAdmin && params.get("add") === "1";
  const acct = db.settings.payoutAccount;

  // Ledger with running balance (oldest → newest), then shown newest first.
  const ledger = useMemo(() => {
    let run = 0;
    return db.ledger
      .map((e) => ({ ...e, balance: (run = Math.round((run + e.amount) * 100) / 100) }))
      .filter((e) => inRange(e.at, range))
      .reverse();
  }, [db.ledger, range]);
  const credits = ledger.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const debits = ledger.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0);

  const valid = Number(f.amount) >= 1000 && f.utr.trim().length >= 10;
  const close = () => setParams({}, { replace: true });
  const submit = () => {
    addFunds({ amount: Number(f.amount), utr: f.utr.trim().toUpperCase(), mode: f.mode, transferDate: f.transferDate, source: f.source, note: "Transferred to payout account" });
    toast(`${inr(f.amount, false)} added to the wallet`);
    setF(EMPTY());
    setTab("funds");
    close();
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
        subtitle="Payout budget held in the company's dedicated payout account. Every movement is recorded in the ledger."
        actions={
          isAdmin && (
            <button className="btn btn--primary" onClick={() => setParams({ add: "1" })}>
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
        <Card title="Dedicated payout account" subtitle="All payouts are sent from this account through the bank API">
          <div className="bank-details">
            {[
              ["Account name", acct.name],
              ["Bank", acct.bank],
              ["Account number", acct.accountNumber],
              ["IFSC", acct.ifsc],
              ["Branch", acct.branch],
              ["Type", acct.type],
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
          <p className="muted small">
            To add funds, an Admin transfers money from the main company account to this account and records it here. In production the bank statement API confirms the credit automatically, and the wallet is reconciled with the real bank balance every day.
          </p>
        </Card>
      </div>

      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "ledger", label: "Ledger" }, { value: "funds", label: "Funds added" }]} />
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
            rows={[...db.funds].sort((a, b) => b.addedAt.localeCompare(a.addedAt))}
            columns={[
              { key: "id", label: "Reference", render: (d) => <span className="mono">{d.id}</span> },
              { key: "amount", label: "Amount", align: "right", render: (d) => <b>{inr(d.amount, false)}</b> },
              { key: "mode", label: "Mode", render: (d) => d.mode },
              { key: "utr", label: "UTR", render: (d) => <span className="mono small">{d.utr}</span> },
              { key: "date", label: "Transfer date", render: (d) => fmtDate(d.transferDate) },
              { key: "source", label: "From", render: (d) => <span className="muted">{d.source}</span> },
              { key: "by", label: "Added by", render: (d) => <span>{userById(d.addedBy)?.name}<small className="block muted">{fmtDateTime(d.addedAt)}</small></span> },
            ]}
          />
        )}
      </Card>

      <Modal
        open={open}
        onClose={close}
        title="Add funds to wallet"
        footer={
          <>
            <button className="btn btn--ghost" onClick={close}>Cancel</button>
            <button className="btn btn--primary" disabled={!valid} onClick={submit}>
              <HandCoins size={16} /> Add {Number(f.amount) > 0 ? inr(f.amount, false) : "funds"}
            </button>
          </>
        }
      >
        <Alert tone="info">
          First transfer the money to the payout account <span className="mono">{acct.accountNumber}</span> ({acct.ifsc}), then record the transfer here so the wallet is credited.
        </Alert>
        <div className="form-grid">
          <Field label="Amount transferred (₹)" required hint="Minimum ₹1,000">
            <input type="number" min="1000" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus />
          </Field>
          <Field label="Transfer mode" required>
            <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
              <option>RTGS</option>
              <option>NEFT</option>
              <option>IMPS</option>
              <option>Internal transfer</option>
            </select>
          </Field>
          <Field label="UTR / bank reference" required hint="From the bank's transfer confirmation">
            <input value={f.utr} onChange={(e) => setF({ ...f, utr: e.target.value })} className="mono" maxLength={22} />
          </Field>
          <Field label="Transfer date" required>
            <input type="date" value={f.transferDate} max={dayKey(new Date())} onChange={(e) => setF({ ...f, transferDate: e.target.value })} />
          </Field>
          <Field label="From account">
            <input value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
