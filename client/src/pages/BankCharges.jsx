import { useMemo, useState } from "react";
import { Landmark, Receipt, Zap } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Alert, Card, DataTable, DateRange, ExportMenu, PageHeader, StatCard, inRange, presetRange } from "../components/ui";
import { BankFeeChart } from "../components/Charts";
import { bankChargeRows, dailySeries } from "../utils/reports";
import { fmtDate, inr, num } from "../utils/format";

// Daily report of the charges the bank deducts for payouts – used to check the bank's monthly debit.
export default function BankCharges() {
  const { db, company } = useStore();
  const [range, setRange] = useState(() => presetRange(6));
  const txns = useMemo(() => db.transactions.filter((t) => inRange(t.createdAt, range)), [db.transactions, range]);
  const rows = useMemo(() => bankChargeRows(txns), [txns]);
  const series = useMemo(() => dailySeries(txns, 30).filter((p) => inRange(p.key, range)), [txns, range]);
  const totals = rows.reduce((s, r) => ({ count: s.count + r.count, imps: s.imps + r.imps, neft: s.neft + r.neft, volume: s.volume + r.volume, bankFees: s.bankFees + r.bankFees }), { count: 0, imps: 0, neft: 0, volume: 0, bankFees: 0 });
  const fees = db.settings.bankFees;

  const cols = [
    { key: "date", label: "Date", format: "date", get: (r) => r.date, render: (r) => fmtDate(r.date) },
    { key: "count", label: "Payouts", align: "right", format: "num", get: (r) => r.count, render: (r) => num(r.count) },
    { key: "volume", label: "Volume", align: "right", format: "inr", get: (r) => r.volume, render: (r) => inr(r.volume, false) },
    { key: "imps", label: "IMPS payouts", align: "right", format: "num", get: (r) => r.imps, render: (r) => `${num(r.imps)} × ${inr(fees.IMPS, false)}` },
    { key: "neft", label: "NEFT payouts", align: "right", format: "num", get: (r) => r.neft, render: (r) => `${num(r.neft)} × ${inr(fees.NEFT, false)}` },
    { key: "bankFees", label: "Total bank charges", align: "right", format: "inr", get: (r) => r.bankFees, render: (r) => <b>{inr(r.bankFees)}</b> },
  ];

  return (
    <>
      <PageHeader title="Bank charges" subtitle="Daily report of fees deducted by the bank for successful payouts" />
      <div className="stats stats--3">
        <StatCard icon={Receipt} label="Charged payouts" value={num(totals.count)} sub={`Volume ${inr(totals.volume, false)}`} />
        <StatCard icon={Zap} tone="cyan" label="IMPS / NEFT" value={`${num(totals.imps)} / ${num(totals.neft)}`} sub={`${inr(fees.IMPS, false)} / ${inr(fees.NEFT, false)} per payout`} />
        <StatCard icon={Landmark} tone="amber" label="Total bank charges" value={inr(totals.bankFees)} sub={company.legalName} />
      </div>
      <Card title="Bank charges per day">
        <BankFeeChart data={series} height={200} />
      </Card>
      <Card pad={false}>
        <div className="toolbar toolbar--wrap">
          <DateRange value={range} onChange={setRange} />
          <ExportMenu columns={cols} rows={rows} filename={`bank-charges-${range.from}-to-${range.to}`} title="Bank charges report" subtitle={`${company.legalName} · ${range.from} to ${range.to}`} />
        </div>
        <DataTable rows={rows} columns={cols} pageSize={15} empty="No successful payouts in this period." />
        <div className="table-total">
          <span>Total</span>
          <span>{num(totals.count)} payouts</span>
          <b>{inr(totals.bankFees)}</b>
        </div>
      </Card>
      <Alert tone="info">Compare this report with the charges (plus GST) the bank debits from the payout account each month. Any difference shows up in the daily reconciliation.</Alert>
    </>
  );
}
