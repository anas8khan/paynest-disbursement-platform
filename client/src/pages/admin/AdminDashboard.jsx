import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Building2, HandCoins, IndianRupee, Landmark, Percent, Receipt, Wallet } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Card, PageHeader, StatCard, StatusBadge, DataTable, Badge } from "../../components/ui";
import { RevenueChart, SharePie, SuccessRateChart, VolumeChart } from "../../components/Charts";
import { dailySeries, summarize } from "../../utils/reports";
import { dayKey, fmtDateTime, fmtTime, inr, inrCompact, num, pct } from "../../utils/format";

export default function AdminDashboard() {
  const { db, balances, companyById } = useStore();
  const navigate = useNavigate();
  const today = dayKey(new Date());

  const data = useMemo(() => {
    const series = dailySeries(db.transactions, 30);
    const todays = db.transactions.filter((t) => dayKey(t.createdAt) === today);
    const month = summarize(db.transactions);
    const tenants = db.companies.filter((c) => c.type === "tenant");
    const share = db.companies
      .map((c) => ({ name: c.name, value: db.transactions.filter((t) => t.companyId === c.id && t.status === "SUCCESS").reduce((s, t) => s + t.amount, 0) }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
    return { series, today: summarize(todays), month, tenants, share };
  }, [db.transactions, db.companies, today]);

  const totalWallet = Object.values(balances).reduce((s, v) => s + v, 0);
  const pendingDeposits = db.deposits.filter((d) => d.status === "pending");
  const recent = [...db.transactions].reverse().slice(0, 8);

  return (
    <>
      <PageHeader title="Platform overview" subtitle={`All tenants · ${fmtDateTime(new Date())}`} actions={<Link className="btn btn--primary" to="/admin/companies?new=1"><Building2 size={16} /> Onboard company</Link>} />

      {pendingDeposits.length > 0 && (
        <div className="callout" onClick={() => navigate("/admin/deposits")} role="button" tabIndex={0}>
          <HandCoins size={18} />
          <span>
            <b>{pendingDeposits.length} deposit{pendingDeposits.length > 1 ? "s" : ""}</b> totalling <b>{inr(pendingDeposits.reduce((s, d) => s + d.amount, 0), false)}</b> waiting for verification before wallets are credited.
          </span>
          <ArrowRight size={16} />
        </div>
      )}

      <div className="stats">
        <StatCard icon={Building2} label="Tenant companies" value={num(data.tenants.length)} sub={`${data.tenants.filter((c) => c.status === "active").length} active · ${data.tenants.filter((c) => c.status !== "active").length} suspended`} />
        <StatCard icon={Wallet} tone="cyan" label="Total wallet balance" value={inrCompact(totalWallet)} sub="Held in pooled payout account" />
        <StatCard icon={IndianRupee} tone="green" label="Today's payout volume" value={inrCompact(data.today.volume)} sub={`${num(data.today.successCount)} successful payouts`} />
        <StatCard icon={Percent} tone="violet" label="Platform revenue (30 days)" value={inr(data.month.platformFees, false)} sub={`Today ${inr(data.today.platformFees, false)}`} />
        <StatCard icon={Landmark} tone="amber" label="Bank fees (30 days)" value={inr(data.month.bankFees, false)} sub={`Today ${inr(data.today.bankFees, false)}`} />
        <StatCard icon={Activity} tone="green" label="Success rate (30 days)" value={pct(data.month.successRate)} sub={`${num(data.month.failedCount)} failed · ${num(data.month.reversedCount)} reversed`} />
      </div>

      <div className="grid grid--2-1">
        <Card title="Daily payout volume" subtitle="Successful payouts, last 30 days">
          <VolumeChart data={data.series} />
        </Card>
        <Card title="Volume by company" subtitle="Last 30 days">
          <SharePie data={data.share} />
        </Card>
      </div>

      <div className="grid grid--2">
        <Card title="Revenue" subtitle="Platform fees (dark) and bank fees (light) per day">
          <RevenueChart data={data.series} />
        </Card>
        <Card title="Transaction success rate" subtitle="Successful ÷ completed payouts per day">
          <SuccessRateChart data={data.series} />
        </Card>
      </div>

      <div className="grid grid--2-1">
        <Card title="Latest transactions" actions={<Link to="/admin/transactions" className="link">View all</Link>} pad={false}>
          <DataTable
            rows={recent}
            pageSize={8}
            onRowClick={() => navigate("/admin/transactions")}
            columns={[
              { key: "id", label: "Transaction", render: (t) => <span className="mono">{t.id}</span> },
              { key: "company", label: "Company", render: (t) => companyById(t.companyId)?.name },
              { key: "ben", label: "Beneficiary", render: (t) => t.beneficiary.name },
              { key: "amount", label: "Amount", align: "right", render: (t) => inr(t.amount) },
              { key: "mode", label: "Mode", render: (t) => <Badge tone={t.mode === "IMPS" ? "indigo" : "cyan"}>{t.mode}</Badge> },
              { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
              { key: "time", label: "Time", render: (t) => fmtTime(t.createdAt) },
            ]}
          />
        </Card>
        <Card title="Tenant wallets" actions={<Link to="/admin/companies" className="link">Manage</Link>} pad={false}>
          <ul className="wallet-list">
            {db.companies.map((c) => (
              <li key={c.id} onClick={() => navigate(`/admin/companies/${c.id}`)}>
                <span>
                  <strong>{c.name}</strong>
                  <small>{c.type === "owner" ? "Platform owner" : c.status === "active" ? (c.fee.type === "percent" ? `${c.fee.value}% fee` : `₹${c.fee.value} / payout`) : "Suspended"}</small>
                </span>
                <b className={(balances[c.id] || 0) < 200000 ? "low" : ""}>{inr(balances[c.id] || 0, false)}</b>
              </li>
            ))}
          </ul>
          <div className="card__foot">
            <Receipt size={14} /> Wallets below ₹2 L are highlighted for a top-up reminder.
          </div>
        </Card>
      </div>
    </>
  );
}
