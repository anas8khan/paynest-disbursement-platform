import { round2 } from "./format";

// Single company: wallet deduction = payout amount + bank fee for the chosen mode. No platform fee.
export function calcFees(settings, amount, mode) {
  const a = round2(Number(amount) || 0);
  const bankFee = a > 0 ? Number(settings.bankFees[mode] || 0) : 0;
  return { amount: a, bankFee, total: round2(a + bankFee) };
}

// After FAILED or REVERSED the wallet has been refunded, so these no longer count towards limits.
export const isActive = (t) => t.status !== "FAILED" && t.status !== "REVERSED";
