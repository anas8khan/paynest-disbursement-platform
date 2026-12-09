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
  beneficiary_added: "cyan",
  beneficiary_bulk_upload: "cyan",
  beneficiary_verified: "green",
  beneficiary_removed: "amber",
  user_created: "violet",
  user_updated: "violet",
  settings_updated: "amber",
  status_enquiry: "gray",
};

export default function AuditLog() {
  const { db, company } = useStore();
  const [range, setRange] = useState(() => presetRange(6));
  const [action, setAction] = useState("all");
  const [actor, setActor] = useState("all");
  const [q, setQ] = useState("");

  const rows = useMemo(
    () =>
      db.audit.filter(
        (a) =>
          inRange(a.at, range) &&
          (action === "all" || a.action === action) &&
          (actor === "all" || a.actorId === actor) &&
          (!q || `${a.actorName} ${a.detail} ${a.ip}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [db.audit, range, action, actor, q]
  );
  const actions = [...new Set(db.audit.map((a) => a.action))].sort();

  const cols = [
    { key: "at", label: "Time", format: "datetime", get: (a) => a.at, render: (a) => <span className="nowrap">{fmtDateTime(a.at)}</span> },
    { key: "action", label: "Action", get: (a) => a.action, render: (a) => <Badge tone={ACTION_TONE[a.action] || "gray"}>{a.action}</Badge> },
    { key: "actor", label: "User", get: (a) => a.actorName },
    { key: "detail", label: "Details", get: (a) => a.detail },
    { key: "ip", label: "IP address", get: (a) => a.ip, render: (a) => <span className="mono small">{a.ip}</span> },
  ];

  return (
    <>
      <PageHeader title="Audit log" subtitle="Every critical action is recorded with user, time and IP address. Entries cannot be edited or deleted." />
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
          <select value={actor} onChange={(e) => setActor(e.target.value)} aria-label="User">
            <option value="all">All users</option>
            {db.users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <ExportMenu columns={cols} rows={rows} filename={`audit-log-${range.from}-to-${range.to}`} title="Audit log" subtitle={`${company.legalName} · ${range.from} to ${range.to}`} />
        </div>
        <DataTable rows={rows} columns={cols} pageSize={20} />
      </Card>
    </>
  );
}
