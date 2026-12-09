import { inr } from "./format";
import { calcFees, isActive } from "./fees";

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// The same checks the backend will run before calling the bank API. Returns one entry per rule.
export function payoutChecks({ db, user, company, beneficiary, amount, mode, balance }) {
  const amt = Number(amount) || 0;
  const fees = calcFees(company, db.settings, amt, mode);
  const now = new Date();
  const todays = db.transactions.filter((t) => isActive(t) && sameDay(t.createdAt, now));
  const userUsed = todays.filter((t) => t.createdBy === user.id).reduce((s, t) => s + t.amount, 0);
  const companyUsed = todays.filter((t) => t.companyId === company.id).reduce((s, t) => s + t.amount, 0);
  const perTxn = Math.min(user.perTxnLimit, company.limits.perTxn);
  const modeMax = db.settings.modeLimits[mode];

  return [
    { key: "permission", label: "User is allowed to initiate payouts", ok: user.status === "active" && user.permissions.payout && company.status === "active", detail: company.status !== "active" ? "Company account is suspended" : user.permissions.payout ? "Permission granted" : "Payout permission not granted by Company Admin" },
    { key: "beneficiary", label: "Beneficiary is verified", ok: !!beneficiary && beneficiary.status === "verified", detail: !beneficiary ? "Select a beneficiary" : beneficiary.status === "verified" ? `${beneficiary.bankName} · ${beneficiary.ifsc}` : "Beneficiary verification pending" },
    { key: "mode", label: `${mode} allowed for this amount`, ok: amt > 0 && company.limits.modes.includes(mode) && amt <= modeMax, detail: amt <= 0 ? "Enter an amount" : amt > modeMax ? `${mode} limit is ${inr(modeMax, false)} per transfer – use NEFT` : `Up to ${inr(modeMax, false)} per transfer` },
    { key: "perTxn", label: "Within per-transaction limit", ok: amt > 0 && amt <= perTxn, detail: `Limit ${inr(perTxn, false)} per payout` },
    { key: "userDaily", label: "Within your daily limit", ok: amt > 0 && userUsed + amt <= user.dailyLimit, detail: `${inr(userUsed, false)} used of ${inr(user.dailyLimit, false)} today` },
    { key: "companyDaily", label: "Within company daily limit", ok: amt > 0 && companyUsed + amt <= company.limits.daily, detail: `${inr(companyUsed, false)} used of ${inr(company.limits.daily, false)} today` },
    { key: "balance", label: "Sufficient wallet balance", ok: amt > 0 && balance >= fees.total, detail: `Needs ${inr(fees.total)} · available ${inr(balance)}` },
  ];
}
