import { useMemo, useState } from "react";
import { Landmark, Percent, Receipt } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Card, DataTable, DateRange, ExportMenu, PageHeader, StatCard, Tabs, inRange, presetRange } from "../components/ui";
import { RevenueChart } from "../components/Charts";
import { billingRows, dailySeries } from "../utils/reports";
import { fmtDate, inr, num } from "../utils/format";

// Daily billing: platform transaction fee report + bank fee report (Super Admin: all companies; Company Admin: own company).
export default function Billing({ scope }) {
  const { db, user, companyById } = useStore();
  const admin = scope === "admin";
  const [tab, setTab] = useState("platform");
  const [range, setRange] = useState(() => presetRange(6));
  const [companyId, setCompanyId] = useState("all");

  const txns = useMemo(() => db.transactions.filter((t) => (admin ? companyId === "all" || t.companyId === companyId : t.companyId === user.companyId) && inRange(t.createdAt, range)), [db.transactions, admin, companyId, user.companyId, range]);
  const rows = useMemo(() => billingRows(txns, db.companies), [txns, db.companies]);
  const series = useMemo(() => dailySeries(txns, 30).filter((p) => inRange(p.key, range)), [txns, range]);
  const totals = rows.reduce((s, r) => ({ count: s.count + r.count, volume: s.volume + r.volume, platformFees: s.platformFees + r.platformFees, bankFees: s.bankFees + r.bankFees }), { count: 0, volume: 0, platformFees: 0, bankFees: 0 });

  const common = [
    { key: "date", label: "Date", format: "date", get: (r) => r.date, render: (r) => fmtDate(r.date) },
    ...(admin ? [{ key: "company", label: "Company", get: (r) => r.company }] : []),
    { key: "count", label: "Total transactions", align: "right", format: "num", get: (r) => r.count, render: (r) => num(r.count) },
  ];
  const platformCols = [
    ...common,
    { key: "volume", label: "Total volume", align: "right", format: "inr", get: (r) => r.volume, render: (r) => inr(r.volume, false) },
    { key: "rule", label: "Fee rule", get: (r) => r.feeRule },
    { key: "platformFees", label: "Platform fee earned", align: "right", format: "inr", get: (r) => r.platformFees, render: (r) => <b>{inr(r.platformFees)}</b> },
  ];
  const bankCols = [
    ...common,
    { key: "imps", label: "IMPS", align: "right", format: "num", get: (r) => r.imps, render: (r) => `${num(r.imps)} × ${inr(db.settings.bankFees.IMPS, false)}` },
    { key: "neft", label: "NEFT", align: "right", format: "num", get: (r) => r.neft, render: (r) => `${num(r.neft)} × ${inr(db.settings.bankFees.NEFT, false)}` },
    { key: "bankFees", label: "Total bank fee", align: "right", format: "inr", get: (r) => r.bankFees, render: (r) => <b>{inr(r.bankFees)}</b> },
  ];
  const cols = tab === "platform" ? platformCols : bankCols;
  const title = tab === "platform" ? "Platform Transaction Fee Report" : "Bank Fee Report";
  const who = admin ? (companyId === "all" ? "All companies" : companyById(companyId)?.legalName) : companyById(user.companyId).legalName;

  return (
    <>
      <PageHeader title={admin ? "Billing & fees" : "Fee reports"} subtitle="Daily billing for successful payouts. Bank fees and platform fees are accounted separately." />
      <div className="stats stats--3">
        <StatCard icon={Receipt} label="Billed transactions" value={num(totals.count)} sub={`Volume ${inr(totals.volume, false)}`} />
        <StatCard icon={Percent} tone="violet" label={admin ? "Platform revenue" : "Platform fees paid"} value={inr(totals.platformFees)} sub={who} />
        <StatCard icon={Landmark} tone="amber" label="Bank fees" value={inr(totals.bankFees)} sub={`IMPS ${inr(db.settings.bankFees.IMPS, false)} · NEFT ${inr(db.settings.bankFees.NEFT, false)} per payout`} />
      </div>
      <Card title="Fees per day" subtitle="Platform fees (dark) and bank fees (light)">
        <RevenueChart data={series} height={200} />
      </Card>
      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "platform", label: "Platform fee report" }, { value: "bank", label: "Bank fee report" }]} />
          <DateRange value={range} onChange={setRange} />
          {admin && (
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} aria-label="Company">
              <option value="all">All companies</option>
              {db.companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          <ExportMenu columns={cols} rows={rows} filename={`${tab}-fee-report-${range.from}-to-${range.to}`} title={title} subtitle={`${who} · ${range.from} to ${range.to}`} />
        </div>
        <DataTable rows={rows} columns={cols} pageSize={15} empty="No successful payouts in this period." />
        <div className="table-total">
          <span>Total</span>
          <span>{num(totals.count)} transactions</span>
          {tab === "platform" ? <b>{inr(totals.platformFees)}</b> : <b>{inr(totals.bankFees)}</b>}
        </div>
      </Card>
    </>
  );
}
