import { useMemo, useState } from "react";
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, IndianRupee, Landmark, Percent } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Card, DateRange, ExportMenu, PageHeader, StatCard, inRange, presetRange } from "../components/ui";
import { SharePie, VolumeChart } from "../components/Charts";
import { dailySeries, summarize } from "../utils/reports";
import { inr, num, pct } from "../utils/format";

export default function Summary() {
  const { db, company } = useStore();
  const [range, setRange] = useState(() => presetRange(29));
  const txns = useMemo(() => db.transactions.filter((t) => t.companyId === company.id && inRange(t.createdAt, range)), [db.transactions, company.id, range]);
  const ledger = useMemo(() => db.ledger.filter((e) => e.companyId === company.id && inRange(e.at, range)), [db.ledger, company.id, range]);
  const s = summarize(txns, ledger);
  const series = useMemo(() => dailySeries(txns, 30).filter((p) => inRange(p.key, range)), [txns, range]);
  const byMode = ["IMPS", "NEFT"].map((m) => ({ name: m, value: txns.filter((t) => t.mode === m && t.status === "SUCCESS").reduce((a, t) => a + t.amount, 0) }));

  const rows = [
    { metric: "Total number of transactions", value: s.count },
    { metric: "Successful transactions", value: s.successCount },
    { metric: "Failed transactions", value: s.failedCount },
    { metric: "Reversed transactions", value: s.reversedCount },
    { metric: "Total payout volume (₹)", value: s.volume },
    { metric: "Total incoming funds (₹)", value: s.incoming },
    { metric: "Total outgoing payouts incl. fees (₹)", value: s.outgoing },
    { metric: "Total bank fees (₹)", value: s.bankFees },
    { metric: "Total platform transaction fees (₹)", value: s.platformFees },
    { metric: "Success rate (%)", value: Number(s.successRate.toFixed(2)) },
  ];

  return (
    <>
      <PageHeader
        title="Business summary"
        subtitle={`${company.legalName} · financial activity for the selected period`}
        actions={<ExportMenu columns={[{ label: "Metric", get: (r) => r.metric }, { label: "Value", get: (r) => r.value, format: "num" }]} rows={rows} filename={`business-summary-${range.from}-to-${range.to}`} title="Business summary" subtitle={`${company.legalName} · ${range.from} to ${range.to}`} />}
      />
      <Card>
        <DateRange value={range} onChange={setRange} />
      </Card>
      <div className="stats">
        <StatCard icon={ArrowLeftRight} label="Total transactions" value={num(s.count)} sub={`${num(s.successCount)} successful · ${num(s.failedCount)} failed`} />
        <StatCard icon={IndianRupee} tone="green" label="Total payout volume" value={inr(s.volume, false)} />
        <StatCard icon={ArrowDownLeft} tone="cyan" label="Total incoming funds" value={inr(s.incoming, false)} sub="Deposits credited to wallet" />
        <StatCard icon={ArrowUpRight} tone="indigo" label="Total outgoing" value={inr(s.outgoing, false)} sub="Payouts + fees" />
        <StatCard icon={Landmark} tone="amber" label="Total bank fees" value={inr(s.bankFees)} />
        <StatCard icon={Percent} tone="violet" label="Total platform fees" value={inr(s.platformFees)} />
        <StatCard icon={Activity} tone="green" label="Success rate" value={pct(s.successRate)} />
      </div>
      <div className="grid grid--2-1">
        <Card title="Daily payout volume">
          <VolumeChart data={series} />
        </Card>
        <Card title="Volume by mode">
          <SharePie data={byMode} />
        </Card>
      </div>
    </>
  );
}
