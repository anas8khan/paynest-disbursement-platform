import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Badge, Card, DataTable, DateRange, Drawer, ExportMenu, PageHeader, StatusBadge, inRange, presetRange, useToast } from "../components/ui";
import { summarize } from "../utils/reports";
import { fmtDateTime, inr, maskAccount, num } from "../utils/format";

export default function Transactions({ scope }) {
  const { db, user, companyById, userById, checkStatus } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const admin = scope === "admin";
  const [range, setRange] = useState(() => presetRange(params.get("id") ? 29 : 6));
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [mode, setMode] = useState("all");
  const [companyId, setCompanyId] = useState("all");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");

  const rows = useMemo(() => {
    const ql = q.toLowerCase();
    return db.transactions
      .filter((t) => (admin ? companyId === "all" || t.companyId === companyId : t.companyId === user.companyId))
      .filter((t) => inRange(t.createdAt, range))
      .filter((t) => status === "all" || t.status === status)
      .filter((t) => mode === "all" || t.mode === mode)
      .filter((t) => (!min || t.amount >= Number(min)) && (!max || t.amount <= Number(max)))
      .filter((t) => !ql || `${t.id} ${t.beneficiary.name} ${t.beneficiary.accountNumber} ${t.utr || ""}`.toLowerCase().includes(ql))
      .reverse();
  }, [db.transactions, admin, companyId, user.companyId, range, status, mode, min, max, q]);

  const s = summarize(rows);
  const selected = params.get("id") ? db.transactions.find((t) => t.id === params.get("id")) : null;
  const open = (t) => setParams({ id: t.id });
  const close = () => setParams({}, { replace: true });

  const columns = [
    { key: "id", label: "Transaction ID", get: (t) => t.id, render: (t) => <span className="mono">{t.id}</span> },
    ...(admin ? [{ key: "company", label: "Company", get: (t) => companyById(t.companyId)?.name }] : []),
    { key: "ben", label: "Beneficiary", get: (t) => t.beneficiary.name, render: (t) => <span>{t.beneficiary.name}<small className="block muted">{t.beneficiary.bankName} · {maskAccount(t.beneficiary.accountNumber)}</small></span> },
    { key: "account", label: "Account number", get: (t) => t.beneficiary.accountNumber, hidden: true },
    { key: "ifsc", label: "IFSC", get: (t) => t.beneficiary.ifsc, hidden: true },
    { key: "amount", label: "Amount", align: "right", format: "inr", get: (t) => t.amount, render: (t) => inr(t.amount) },
    { key: "bankFee", label: "Bank fee", align: "right", format: "inr", get: (t) => t.bankFee, render: (t) => inr(t.bankFee) },
    { key: "platformFee", label: "Platform fee", align: "right", format: "inr", get: (t) => t.platformFee, render: (t) => inr(t.platformFee) },
    { key: "mode", label: "Mode", get: (t) => t.mode, render: (t) => <Badge tone={t.mode === "IMPS" ? "indigo" : "cyan"}>{t.mode}</Badge> },
    { key: "status", label: "Status", get: (t) => t.status, render: (t) => <StatusBadge status={t.status} /> },
    { key: "utr", label: "UTR", get: (t) => t.utr || "", render: (t) => <span className="mono small">{t.utr || "—"}</span> },
    { key: "time", label: "Timestamp", format: "datetime", get: (t) => t.createdAt, render: (t) => <span className="nowrap">{fmtDateTime(t.createdAt)}</span> },
  ];

  return (
    <>
      <PageHeader title={admin ? "All transactions" : "Transactions"} subtitle={admin ? "Every payout across all companies" : "Payout history for your company"} />
      <div className="mini-stats">
        <div><span>Transactions</span><b>{num(s.count)}</b></div>
        <div><span>Payout volume</span><b>{inr(s.volume, false)}</b></div>
        <div><span>Bank fees</span><b>{inr(s.bankFees)}</b></div>
        <div><span>Platform fees</span><b>{inr(s.platformFees)}</b></div>
        <div><span>Success rate</span><b>{s.successRate.toFixed(1)}%</b></div>
      </div>
      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <DateRange value={range} onChange={setRange} />
          <span className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Txn ID, beneficiary, account or UTR" />
          </span>
          {admin && (
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} aria-label="Company">
              <option value="all">All companies</option>
              {db.companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="all">All statuses</option>
            {["CREATED", "PROCESSING", "SUCCESS", "FAILED", "REVERSED"].map((x) => (
              <option key={x} value={x}>{x.charAt(0) + x.slice(1).toLowerCase()}</option>
            ))}
          </select>
          <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Mode">
            <option value="all">IMPS & NEFT</option>
            <option value="IMPS">IMPS</option>
            <option value="NEFT">NEFT</option>
          </select>
          <span className="amount-range">
            <input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="Min ₹" aria-label="Minimum amount" />
            <input type="number" min="0" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Max ₹" aria-label="Maximum amount" />
          </span>
          <ExportMenu columns={columns} rows={rows} filename={`transactions-${range.from}-to-${range.to}`} title="Transaction report" subtitle={`${range.from} to ${range.to}${admin ? "" : ` · ${companyById(user.companyId).legalName}`}`} />
        </div>
        <DataTable rows={rows} columns={columns.filter((c) => !c.hidden)} onRowClick={open} pageSize={15} />
      </Card>

      <Drawer open={!!selected} onClose={close} title="Transaction details">
        {selected && (
          <div className="txn-detail">
            <div className="txn-detail__head">
              <span className="mono">{selected.id}</span>
              <StatusBadge status={selected.status} />
            </div>
            <div className="txn-detail__amount">{inr(selected.amount)}</div>
            <dl className="kv">
              {admin && <div><dt>Company</dt><dd>{companyById(selected.companyId)?.name}</dd></div>}
              <div><dt>Beneficiary</dt><dd>{selected.beneficiary.name}</dd></div>
              <div><dt>Account</dt><dd className="mono">{selected.beneficiary.accountNumber}</dd></div>
              <div><dt>IFSC / Bank</dt><dd>{selected.beneficiary.ifsc} · {selected.beneficiary.bankName}</dd></div>
              <div><dt>Mode</dt><dd>{selected.mode}</dd></div>
              <div><dt>Bank fee</dt><dd>{inr(selected.bankFee)}</dd></div>
              <div><dt>Platform fee</dt><dd>{inr(selected.platformFee)}</dd></div>
              <div className="kv__total"><dt>Wallet debit</dt><dd>{inr(selected.total)}</dd></div>
              <div><dt>UTR</dt><dd className="mono">{selected.utr || "—"}</dd></div>
              <div><dt>Remarks</dt><dd>{selected.remarks || "—"}</dd></div>
              <div><dt>Initiated by</dt><dd>{userById(selected.createdBy)?.name || "—"}</dd></div>
            </dl>
            <h4>Bank response</h4>
            <div className={`bank-resp bank-resp--${selected.status.toLowerCase()}`}>
              <span className="mono">{selected.bankResponse.code}</span> {selected.bankResponse.message}
            </div>
            {selected.status === "PROCESSING" && (
              <button className="btn btn--ghost btn--block" onClick={() => { checkStatus(selected.id); toast("Status enquiry sent to bank"); }}>
                <RefreshCw size={14} /> Check status with bank
              </button>
            )}
            <h4>Lifecycle</h4>
            <ol className="timeline">
              {selected.history.map((h) => (
                <li key={h.status + h.at}>
                  <StatusBadge status={h.status} />
                  <span>{fmtDateTime(h.at)}</span>
                </li>
              ))}
            </ol>
            {(selected.status === "FAILED" || selected.status === "REVERSED") && <p className="muted small">{inr(selected.total)} was refunded to the company wallet.</p>}
          </div>
        )}
      </Drawer>
    </>
  );
}
