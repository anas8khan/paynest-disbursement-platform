import { useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Card, DataTable, Field, Modal, PageHeader, StatusBadge, Tabs, useToast } from "../../components/ui";
import { fmtDate, fmtDateTime, inr } from "../../utils/format";

export default function Deposits() {
  const { db, companyById, userById, creditDeposit, rejectDeposit, balances } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState("pending");
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState("UTR not found in bank statement");
  const rows = db.deposits.filter((d) => tab === "all" || d.status === tab).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const pending = db.deposits.filter((d) => d.status === "pending");

  return (
    <>
      <PageHeader title="Wallet credits" subtitle="Verify tenant deposits against the PayNest bank statement before crediting wallets" />
      <Alert tone="info" title="How it works">
        A tenant transfers money to the pooled account and submits the UTR. Match the UTR and amount with the bank statement (in production: the bank's statement API / reconciliation file), then credit. Every credit is a ledger entry and an audit-log event.
      </Alert>
      <Card pad={false}>
        <div className="toolbar">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "pending", label: "Awaiting verification", count: pending.length }, { value: "credited", label: "Credited" }, { value: "rejected", label: "Rejected" }, { value: "all", label: "All" }]} />
        </div>
        <DataTable
          rows={rows}
          empty={tab === "pending" ? "Nothing to verify – all deposits are processed." : "No deposits."}
          columns={[
            { key: "id", label: "Reference", render: (d) => <span className="mono">{d.id}</span> },
            { key: "company", label: "Company", render: (d) => <span><strong>{companyById(d.companyId)?.name}</strong><small className="block muted">Wallet {inr(balances[d.companyId] || 0, false)}</small></span> },
            { key: "amount", label: "Amount", align: "right", render: (d) => <b>{inr(d.amount, false)}</b> },
            { key: "utr", label: "UTR · mode", render: (d) => <span><span className="mono small">{d.utr}</span><small className="block muted">{d.mode} · {fmtDate(d.depositDate)}</small></span> },
            { key: "by", label: "Submitted", render: (d) => <span>{userById(d.submittedBy)?.name}<small className="block muted">{fmtDateTime(d.submittedAt)}</small></span> },
            { key: "status", label: "Status", render: (d) => <span><StatusBadge status={d.status} />{d.note && <small className="block muted">{d.note}</small>}</span> },
            {
              key: "act",
              label: "",
              render: (d) =>
                d.status === "pending" && (
                  <div className="row-actions">
                    <button className="btn btn--primary btn--sm" onClick={() => { creditDeposit(d.id); toast(`${inr(d.amount, false)} credited to ${companyById(d.companyId)?.name}`); }}>
                      <CircleCheck size={14} /> Verify & credit
                    </button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setReject(d)}>
                      <CircleX size={14} /> Reject
                    </button>
                  </div>
                ),
            },
          ]}
        />
      </Card>
      <Modal
        open={!!reject}
        onClose={() => setReject(null)}
        title={`Reject ${reject?.id}`}
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setReject(null)}>Cancel</button>
            <button className="btn btn--danger" disabled={!reason.trim()} onClick={() => { rejectDeposit(reject.id, reason.trim()); toast("Deposit rejected – tenant notified", "error"); setReject(null); }}>
              Reject deposit
            </button>
          </>
        }
      >
        <Field label="Reason (shown to the tenant)" required>
          <input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
