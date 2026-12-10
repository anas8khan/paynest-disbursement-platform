import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftRight, Clock, IndianRupee, Plus, Receipt, Send, Upload, Wallet, Hourglass } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Badge, Card, DataTable, PageHeader, StatCard, StatusBadge } from "../../components/ui";
import { VolumeChart } from "../../components/Charts";
import { dailySeries, summarize } from "../../utils/reports";
import { dayKey, feeLabel, fmtTime, inr, inrCompact, num } from "../../utils/format";

export default function TenantDashboard() {
  const { db, user, company, balances } = useStore();
  const navigate = useNavigate();
  const today = dayKey(new Date());
  const mine = useMemo(() => db.transactions.filter((t) => t.companyId === company.id), [db.transactions, company.id]);
  const todays = mine.filter((t) => dayKey(t.createdAt) === today);
  const s = summarize(todays);
  const all = summarize(mine);
  const series = useMemo(() => dailySeries(mine, 14), [mine]);
  const balance = balances[company.id] || 0;
  const pendingDeposit = db.deposits.find((d) => d.companyId === company.id && d.status === "pending");
  const avgDaily = all.outgoing / 30;
  const recent = [...mine].reverse().slice(0, 8);

  const actions = [
    { to: "/app/payout", label: "Initiate payout", icon: Send, tone: "primary" },
    { to: "/app/beneficiaries?add=1", label: "Add beneficiary", icon: Plus },
    { to: "/app/beneficiaries?bulk=1", label: "Bulk upload beneficiaries", icon: Upload },
    { to: "/app/transactions", label: "View transactions", icon: ArrowLeftRight },
  ];

  return (
    <>
      <PageHeader title={`Welcome, ${user.name.split(" ")[0]}`} subtitle={`${company.legalName} · platform fee ${feeLabel(company)}`} actions={<Link className="btn btn--primary" to="/app/payout"><Send size={16} /> New payout</Link>} />

      {balance < avgDaily * 1.5 && !pendingDeposit && (
        <Alert tone="warning" title="Wallet balance is running low">
          Your balance covers less than 1.5 days of average payouts. <Link to="/app/wallet">Add funds</Link> to avoid failed payouts.
        </Alert>
      )}
      {pendingDeposit && (
        <Alert tone="info" title="Deposit awaiting verification">
          {inr(pendingDeposit.amount, false)} (UTR {pendingDeposit.utr}) will be credited to your wallet once PayNest verifies it against the bank statement.
        </Alert>
      )}

      <div className="stats">
        <StatCard icon={Wallet} tone="indigo" label="Wallet balance" value={inr(balance)} sub={<Link to="/app/wallet">View ledger →</Link>} />
        <StatCard icon={IndianRupee} tone="green" label="Today's payout amount" value={inrCompact(s.volume)} sub={`${num(s.successCount)} successful`} />
        <StatCard icon={ArrowLeftRight} tone="cyan" label="Total transactions today" value={num(s.count)} sub={`${num(all.count)} in last 30 days`} />
        <StatCard icon={Hourglass} tone="amber" label="Pending transactions" value={num(s.pendingCount)} sub="Awaiting bank confirmation" />
        <StatCard icon={Receipt} tone="violet" label="Today's fees" value={inr(s.platformFees + s.bankFees)} sub={`Platform ${inr(s.platformFees)} · Bank ${inr(s.bankFees)}`} />
      </div>

      <div className="quick-actions">
        {actions.map((a) => (
          <button key={a.to} className={`quick-action${a.tone ? " quick-action--primary" : ""}`} onClick={() => navigate(a.to)}>
            <a.icon size={20} />
            <span>{a.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid--2-1">
        <Card title="Payout volume" subtitle="Successful payouts, last 14 days">
          <VolumeChart data={series} height={240} />
        </Card>
        <Card title="Last 30 days">
          <dl className="kv">
            <div><dt>Total payouts</dt><dd>{num(all.count)}</dd></div>
            <div><dt>Payout volume</dt><dd>{inr(all.volume, false)}</dd></div>
            <div><dt>Platform fees</dt><dd>{inr(all.platformFees)}</dd></div>
            <div><dt>Bank fees</dt><dd>{inr(all.bankFees)}</dd></div>
            <div><dt>Success rate</dt><dd>{all.successRate.toFixed(1)}%</dd></div>
            <div><dt>Your limits</dt><dd>{inr(user.perTxnLimit, false)} / payout · {inr(user.dailyLimit, false)} / day</dd></div>
          </dl>
          <Link to="/app/summary" className="link">Open business summary →</Link>
        </Card>
      </div>

      <Card title="Recent transactions" actions={<Link to="/app/transactions" className="link">View all</Link>} pad={false}>
        <DataTable
          rows={recent}
          pageSize={8}
          onRowClick={(t) => navigate(`/app/transactions?id=${t.id}`)}
          empty="No payouts yet – start with “New payout”."
          columns={[
            { key: "id", label: "Transaction", render: (t) => <span className="mono">{t.id}</span> },
            { key: "ben", label: "Beneficiary", render: (t) => t.beneficiary.name },
            { key: "amount", label: "Amount", align: "right", render: (t) => inr(t.amount) },
            { key: "fees", label: "Fees", align: "right", render: (t) => inr(t.bankFee + t.platformFee) },
            { key: "mode", label: "Mode", render: (t) => <Badge tone={t.mode === "IMPS" ? "indigo" : "cyan"}>{t.mode}</Badge> },
            { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
            { key: "time", label: "Time", render: (t) => <span className="muted"><Clock size={12} /> {fmtTime(t.createdAt)}</span> },
          ]}
        />
      </Card>
    </>
  );
}
