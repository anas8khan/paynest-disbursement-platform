const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrFmt0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("en-IN");

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const inr = (n, decimals = true) => (decimals ? inrFmt : inrFmt0).format(Number(n) || 0);
export const num = (n) => numFmt.format(Number(n) || 0);

// ₹12.4 L / ₹1.25 Cr – for chart axes and compact cards
export function inrCompact(n) {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(2).replace(/\.?0+$/, "")} Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1).replace(/\.0$/, "")} L`;
  if (a >= 1e3) return `₹${(v / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
  return `₹${Math.round(v)}`;
}

export const pct = (n, digits = 1) => `${(Number(n) || 0).toFixed(digits)}%`;

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const startOfDay = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);

export const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
export const fmtDateShort = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
export const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
export const fmtDateTime = (d) => `${fmtDate(d)}, ${fmtTime(d)}`;

export const maskAccount = (ac = "") => (ac.length > 4 ? `${"X".repeat(Math.min(ac.length - 4, 8))}${ac.slice(-4)}` : ac);

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

export const feeLabel = (company) =>
  company.type === "owner" ? "No platform fee (owner)" : company.fee.type === "percent" ? `${company.fee.value}% per payout` : `${inr(company.fee.value)} per payout`;
