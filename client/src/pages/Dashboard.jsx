import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowLeftRight, Clock, Hourglass, IndianRupee, Landmark, Plus, Send, Upload, Wallet } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Alert, Badge, Card, DataTable, PageHeader, StatCard, StatusBadge } from "../components/ui";
import { SharePie, SuccessRateChart, VolumeChart } from "../components/Charts";
import { dailySeries, summarize } from "../utils/reports";
import { dayKey, fmtTime, inr, inrCompact, num, pct } from "../utils/format";

export default function Dashboard() {
  const { db, user, company, balance, isAdmin } = useStore();
  const navigate = useNavigate();
  const today = dayKey(new Date());

  const d = useMemo(() => {
    const todays = db.transactions.filter((t) => dayKey(t.createdAt) === today);
    const series = dailySeries(db.transactions, 30);
    const byMode = ["IMPS", "NEFT"].map((m) => ({ name: m, value: db.transactions.filter((t) => t.mode === m && t.status === "SUCCESS").reduce((s, t) => s + t.amount, 0) }));
    const byBen = {};
    db.transactions.filter((t) => t.status === "SUCCESS").forEach((t) => (byBen[t.beneficiary.name] = (byBen[t.beneficiary.name] || 0) + t.amount));
    const top = Object.entries(byBen).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { today: summarize(todays), month: summarize(db.transactions), series, byMode, top };
  }, [db.transactions, today]);

  const avgDaily = d.month.outgoing / 30;
  const recent = [...db.transactions].reverse().slice(0, 8);
  const actions = [
    { to: "/payout", label: "Initiate payout", icon: Send, primary: true },
    { to: "/beneficiaries?add=1", label: "Add beneficiary", icon: Plus },
    { to: "/beneficiaries?bulk=1", label: "Bulk upload beneficiaries", icon: Upload },
    { to: "/transactions", label: "View transactions", icon: ArrowLeftRight },
  ];

  return (
    <>
      <PageHeader title={`Welcome, ${user.name.split(" ")[0]}`} subtitle={`${company.legalName} · bank charges IMPS ${inr(db.settings.bankFees.IMPS, false)} / NEFT ${inr(db.settings.bankFees.NEFT, false)} per payout`} actions={<Link className="btn btn--primary" to="/payout"><Send size={16} /> New payout</Link>} />

      {balance < Math.max(db.settings.lowBalanceAlert, avgDaily * 1.5) && (
        <Alert tone="warning" title="Wallet balance is running low">
          {inr(balance, false)} left – about {Math.max(0, balance / avgDaily).toFixed(1)} days of average payouts. {isAdmin ? <Link to="/wallet?add=1">Add funds</Link> : "Ask an Admin to add funds."}
        </Alert>
      )}

      <div className="stats">
        <StatCard icon={Wallet} label="Wallet balance" value={inrCompact(balance)} sub={<Link to="/wallet">{inr(balance)} · ledger →</Link>} />
        <StatCard icon={IndianRupee} tone="green" label="Today's payout amount" value={inrCompact(d.today.volume)} sub={`${num(d.today.successCount)} successful`} />
        <StatCard icon={ArrowLeftRight} tone="cyan" label="Transactions today" value={num(d.today.count)} sub={`${num(d.month.count)} in last 30 days`} />
        <StatCard icon={Hourglass} tone="amber" label="Pending" value={num(d.today.pendingCount)} sub="Awaiting bank confirmation" />
        <StatCard icon={Landmark} tone="violet" label="Bank charges today" value={inr(d.today.bankFees)} sub={`${inr(d.month.bankFees, false)} in 30 days`} />
        <StatCard icon={Activity} tone="green" label="Success rate (30 days)" value={pct(d.month.successRate)} sub={`${num(d.month.failedCount)} failed · ${num(d.month.reversedCount)} reversed`} />
      </div>

      <div className="quick-actions">
        {actions.map((a) => (
          <button key={a.to} className={`quick-action${a.primary ? " quick-action--primary" : ""}`} onClick={() => navigate(a.to)}>
            <a.icon size={20} />
            <span>{a.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid--2-1">
        <Card title="Daily payout volume" subtitle="Successful payouts, last 30 days">
          <VolumeChart data={d.series} />
        </Card>
        <Card title="IMPS vs NEFT" subtitle="Volume, last 30 days">
          <SharePie data={d.byMode} />
        </Card>
      </div>

      <div className="grid grid--2">
        <Card title="Transaction success rate" subtitle="Successful ÷ completed payouts per day">
          <SuccessRateChart data={d.series} />
        </Card>
        <Card title="Top beneficiaries" subtitle="By amount paid, last 30 days">
          <ul className="top-list">
            {d.top.map(([name, amt]) => (
              <li key={name}>
                <span>{name}</span>
                <b>{inr(amt, false)}</b>
                <i style={{ width: `${(amt / d.top[0][1]) * 100}%` }} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Recent transactions" actions={<Link to="/transactions" className="link">View all</Link>} pad={false}>
        <DataTable
          rows={recent}
          pageSize={8}
          onRowClick={(t) => navigate(`/transactions?id=${t.id}`)}
          empty="No payouts yet – start with “New payout”."
          columns={[
            { key: "id", label: "Transaction", render: (t) => <span className="mono">{t.id}</span> },
            { key: "ben", label: "Beneficiary", render: (t) => t.beneficiary.name },
            { key: "amount", label: "Amount", align: "right", render: (t) => inr(t.amount) },
            { key: "fee", label: "Bank fee", align: "right", render: (t) => inr(t.bankFee) },
            { key: "mode", label: "Mode", render: (t) => <Badge tone={t.mode === "IMPS" ? "indigo" : "cyan"}>{t.mode}</Badge> },
            { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
            { key: "time", label: "Time", render: (t) => <span className="muted"><Clock size={12} /> {fmtTime(t.createdAt)}</span> },
          ]}
        />
      </Card>
    </>
  );
}
