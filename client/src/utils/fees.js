import { round2 } from "./format";

// Wallet deduction = payout amount + bank fee (per mode) + platform transaction fee (per tenant).
// The platform owner's own payouts carry no platform fee.
export function calcFees(company, settings, amount, mode) {
  const a = round2(Number(amount) || 0);
  const bankFee = a > 0 ? Number(settings.bankFees[mode] || 0) : 0;
  let platformFee = 0;
  if (a > 0 && company && company.type !== "owner") {
    platformFee = company.fee.type === "percent" ? round2((a * company.fee.value) / 100) : round2(company.fee.value);
  }
  return { amount: a, bankFee, platformFee, total: round2(a + bankFee + platformFee) };
}

// Statuses after which the wallet holds no money for the transaction (it was refunded).
export const REFUNDED = new Set(["FAILED", "REVERSED"]);
// Only successful payouts count towards billing.
export const isBillable = (t) => t.status === "SUCCESS";
// Counts towards a user's daily limit (anything not refunded).
export const isActive = (t) => !REFUNDED.has(t.status);
