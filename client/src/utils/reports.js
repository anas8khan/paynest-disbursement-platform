import { addDays, dayKey, fmtDateShort, round2, startOfDay } from "./format";

export function summarize(txns, ledger = []) {
  const ok = txns.filter((t) => t.status === "SUCCESS");
  const done = txns.filter((t) => ["SUCCESS", "FAILED", "REVERSED"].includes(t.status));
  const sum = (arr, f) => round2(arr.reduce((s, x) => s + f(x), 0));
  return {
    count: txns.length,
    successCount: ok.length,
    failedCount: txns.filter((t) => t.status === "FAILED").length,
    reversedCount: txns.filter((t) => t.status === "REVERSED").length,
    pendingCount: txns.filter((t) => t.status === "PROCESSING" || t.status === "CREATED").length,
    volume: sum(ok, (t) => t.amount),
    bankFees: sum(ok, (t) => t.bankFee),
    platformFees: sum(ok, (t) => t.platformFee),
    outgoing: sum(ok, (t) => t.total),
    incoming: sum(ledger.filter((e) => e.type === "DEPOSIT"), (e) => e.amount),
    successRate: done.length ? (ok.length / done.length) * 100 : 100,
  };
}

// One point per day for the last `days` days.
export function dailySeries(txns, days = 30) {
  const today = startOfDay();
  const map = {};
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    map[dayKey(d)] = { key: dayKey(d), label: fmtDateShort(d), volume: 0, count: 0, success: 0, done: 0, platformFees: 0, bankFees: 0 };
  }
  for (const t of txns) {
    const p = map[dayKey(t.createdAt)];
    if (!p) continue;
    p.count++;
    if (["SUCCESS", "FAILED", "REVERSED"].includes(t.status)) p.done++;
    if (t.status === "SUCCESS") {
      p.success++;
      p.volume += t.amount;
      p.platformFees += t.platformFee;
      p.bankFees += t.bankFee;
    }
  }
  return Object.values(map).map((p) => ({ ...p, volume: round2(p.volume), platformFees: round2(p.platformFees), bankFees: round2(p.bankFees), successRate: p.done ? round2((p.success / p.done) * 100) : null }));
}

// Daily billing rows: one per (day, company). Only successful payouts are billed.
export function billingRows(txns, companies) {
  const rows = {};
  for (const t of txns) {
    if (t.status !== "SUCCESS") continue;
    const k = `${dayKey(t.createdAt)}|${t.companyId}`;
    const c = companies.find((x) => x.id === t.companyId);
    rows[k] ||= { id: k, date: dayKey(t.createdAt), companyId: t.companyId, company: c?.name || t.companyId, feeRule: c?.type === "owner" ? "Owner – no fee" : c?.fee.type === "percent" ? `${c.fee.value}%` : `₹${c?.fee.value} fixed`, count: 0, imps: 0, neft: 0, volume: 0, platformFees: 0, bankFees: 0 };
    const r = rows[k];
    r.count++;
    if (t.mode === "IMPS") r.imps++;
    else r.neft++;
    r.volume = round2(r.volume + t.amount);
    r.platformFees = round2(r.platformFees + t.platformFee);
    r.bankFees = round2(r.bankFees + t.bankFee);
  }
  return Object.values(rows).sort((a, b) => b.date.localeCompare(a.date) || a.company.localeCompare(b.company));
}

export const walletAt = (ledger, companyId) => round2(ledger.filter((e) => e.companyId === companyId).reduce((s, e) => s + e.amount, 0));
