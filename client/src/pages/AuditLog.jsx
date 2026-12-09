import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Badge, Card, DataTable, DateRange, ExportMenu, PageHeader, inRange, presetRange } from "../components/ui";
import { fmtDateTime } from "../utils/format";

const ACTION_TONE = {
  user_login: "gray",
  user_logout: "gray",
  payout_initiated: "indigo",
  payout_success: "green",
  payout_failed: "red",
  wallet_credited: "green",
  deposit_submitted: "cyan",
  deposit_rejected: "red",
  beneficiary_added: "cyan",
  beneficiary_bulk_upload: "cyan",
  beneficiary_verified: "green",
  beneficiary_removed: "amber",
  user_created: "violet",
  user_updated: "violet",
  company_onboarded: "violet",
  company_updated: "violet",
  company_suspended: "red",
  company_activated: "green",
  settings_updated: "amber",
  status_enquiry: "gray",
};

export default function AuditLog({ scope }) {
  const { db, user, companyById } = useStore();
  const admin = scope === "admin";
  const [range, setRange] = useState(() => presetRange(6));
  const [action, setAction] = useState("all");
  const [q, setQ] = useState("");

  const rows = useMemo(
    () =>
      db.audit.filter(
        (a) =>
          (admin || a.companyId === user.companyId) &&
          inRange(a.at, range) &&
          (action === "all" || a.action === action) &&
          (!q || `${a.actorName} ${a.detail} ${a.ip}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [db.audit, admin, user.companyId, range, action, q]
  );
  const actions = [...new Set(db.audit.map((a) => a.action))].sort();

  const cols = [
    { key: "at", label: "Time", format: "datetime", get: (a) => a.at, render: (a) => <span className="nowrap">{fmtDateTime(a.at)}</span> },
    { key: "action", label: "Action", get: (a) => a.action, render: (a) => <Badge tone={ACTION_TONE[a.action] || "gray"}>{a.action}</Badge> },
    { key: "actor", label: "User", get: (a) => a.actorName },
    ...(admin ? [{ key: "company", label: "Company", get: (a) => (a.companyId ? companyById(a.companyId)?.name : "") }] : []),
    { key: "detail", label: "Details", get: (a) => a.detail },
    { key: "ip", label: "IP address", get: (a) => a.ip, render: (a) => <span className="mono small">{a.ip}</span> },
  ];

  return (
    <>
      <PageHeader title={admin ? "Audit logs" : "Activity log"} subtitle="Every critical action is recorded with user, time and IP address. Entries cannot be edited or deleted." />
      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <DateRange value={range} onChange={setRange} />
          <span className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="User, detail or IP" />
          </span>
          <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
            <option value="all">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <ExportMenu columns={cols} rows={rows} filename={`audit-log-${range.from}-to-${range.to}`} title="Audit log" subtitle={`${range.from} to ${range.to}`} />
        </div>
        <DataTable rows={rows} columns={cols} pageSize={20} />
      </Card>
    </>
  );
}
