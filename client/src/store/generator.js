// Deterministic demo data for ONE company, generated relative to "today" so the prototype always looks current.
// The wallet balance is always derived from ledger entries, never stored directly.
import { calcFees } from "../utils/fees";
import { lookupIfsc } from "../utils/ifsc";
import { addDays, dayKey, round2, startOfDay } from "../utils/format";

export const DEMO_PASSWORD = "Demo@123";
export const DEMO_OTP = "246810";

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const COMPANY = {
  name: "Sharma Logistics",
  legalName: "Sharma Logistics Pvt Ltd",
  pan: "AAKCS7310M",
  gstin: "07AAKCS7310M1Z2",
  address: "Plot 14, Transport Nagar, New Delhi – 110042",
};

export const SETTINGS = {
  bankFees: { IMPS: 5, NEFT: 3 },
  modeLimits: { IMPS: 500000, NEFT: 10000000 },
  limits: { perTxn: 500000, daily: 5000000 },
  lowBalanceAlert: 300000,
  payoutAccount: {
    name: "Sharma Logistics Pvt Ltd",
    bank: "Partner Bank (demo)",
    branch: "Connaught Place, New Delhi",
    accountNumber: "500100987654321",
    ifsc: "PRTN0000101",
    type: "Current account (dedicated payout account)",
  },
  bank: {
    provider: "Partner Bank – Corporate API Banking",
    environment: "sandbox",
    status: "connected",
    baseUrl: "https://sandbox.partnerbank.example/api/v1",
    clientId: "sl_sbx_7f3c9a21d4",
    authMethod: "OAuth 2.0 client credentials + RSA-SHA256 request signing",
    tokenExpiryMinutes: 30,
    webhookUrl: "https://payouts.sharmalogistics.example/webhooks/bank",
    ipWhitelist: ["13.234.112.45", "13.235.88.190"],
    retry: { maxAttempts: 3, backoffSeconds: 30 },
    statusPollMinutes: 5,
  },
};

export const BANK_ENDPOINTS = [
  { name: "Account balance", method: "GET", path: "/accounts/balance" },
  { name: "Add beneficiary", method: "POST", path: "/beneficiaries" },
  { name: "Verify beneficiary (penny drop)", method: "POST", path: "/beneficiaries/verify" },
  { name: "IMPS payout", method: "POST", path: "/payouts/imps" },
  { name: "NEFT payout", method: "POST", path: "/payouts/neft" },
  { name: "Transaction status", method: "GET", path: "/payouts/{reference}/status" },
  { name: "Account statement", method: "GET", path: "/accounts/statement" },
  { name: "Webhook callback (inbound)", method: "POST", path: "/webhooks/bank" },
];

const USERS = [
  { id: "u1", name: "Rohit Sharma", email: "rohit@sharmalogistics.in", role: "admin", title: "Director", mfa: true },
  { id: "u2", name: "Priya Nair", email: "priya@sharmalogistics.in", role: "admin", title: "Finance Manager", mfa: true },
  { id: "u3", name: "Neha Verma", email: "neha@sharmalogistics.in", role: "user", title: "Operations Executive", perTxn: 100000, daily: 1000000 },
  { id: "u4", name: "Imran Ali", email: "imran@sharmalogistics.in", role: "user", title: "Fleet Coordinator", perTxn: 50000, daily: 500000, canBeneficiary: false },
  { id: "u5", name: "Suresh Patil", email: "suresh@sharmalogistics.in", role: "user", title: "Accounts Executive", perTxn: 200000, daily: 2000000 },
  { id: "u6", name: "Deepak Yadav", email: "deepak@sharmalogistics.in", role: "user", title: "Operations Executive", perTxn: 50000, daily: 500000, status: "inactive" },
];

const BENEFICIARY_NAMES = [
  "Ramesh Yadav (Driver)", "Sanjay Kumar (Driver)", "Baldev Singh (Driver)", "Gopal Mishra (Driver)", "Lakhan Pal (Driver)",
  "Vinod Chauhan (Driver)", "Jagdish Prasad (Driver)", "Mukesh Thakur (Driver)", "Raju Verma (Driver)", "Harpreet Gill (Driver)",
  "Mahesh Transport Co", "Highway Fuels", "Prakash Tyres", "Shiv Shakti Carriers", "Om Sai Loaders",
  "Delhi Auto Spares", "National Highway Toll Services", "Krishna Weighbridge", "Aman Mechanic Works", "Raj Warehousing",
];

const BANK_CODES = ["SBIN", "HDFC", "ICIC", "UTIB", "PUNB", "KKBK", "BARB", "CNRB", "UBIN", "IDIB", "YESB", "INDB", "BKID"];

export const FAIL_REASONS = [
  { code: "ACCOUNT_NOT_FOUND", message: "Beneficiary account does not exist" },
  { code: "BANK_TIMEOUT", message: "Beneficiary bank did not respond in time" },
  { code: "ACCOUNT_FROZEN", message: "Beneficiary account is blocked or frozen" },
];

const REMARKS_DRIVER = ["Trip advance", "Fuel advance", "Salary", "Toll reimbursement", "Trip settlement"];
const REMARKS_VENDOR = ["Invoice settlement", "Vendor payment", "Tyre purchase", "Maintenance bill", "Warehouse rent"];

export function makeUtr(mode, date, rnd = Math.random) {
  const d = new Date(date);
  const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  const digits = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join("");
  const yd = `${String(d.getFullYear()).slice(-1)}${String(doy).padStart(3, "0")}`;
  return mode === "IMPS" ? `${yd}${digits(8)}` : `PRTNN${yd}${digits(7)}`;
}

export function generateDemoData(now = new Date()) {
  const rnd = mulberry32(20261209);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const today = startOfDay(now);
  const at = (daysAgo, minutes) => new Date(today.getTime() - daysAgo * 86400000 + minutes * 60000);
  const nowMinutes = Math.floor((now - today) / 60000);

  const settings = JSON.parse(JSON.stringify(SETTINGS));
  settings.bank.lastCheckedAt = new Date(now.getTime() - 4 * 60000).toISOString();

  const users = USERS.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    title: u.title,
    role: u.role,
    status: u.status || "active",
    mfa: !!u.mfa,
    perTxnLimit: u.perTxn ?? SETTINGS.limits.perTxn,
    dailyLimit: u.daily ?? SETTINGS.limits.daily,
    permissions: { payout: true, beneficiary: u.canBeneficiary !== false },
    createdAt: at(90, 12 * 60).toISOString(),
    lastLoginAt: (u.status === "inactive" ? at(int(41, 45), int(9 * 60, 10 * 60)) : at(int(0, 2), int(9 * 60, 10 * 60))).toISOString(),
  }));

  const beneficiaries = BENEFICIARY_NAMES.map((name, i) => {
    const ifsc = `${pick(BANK_CODES)}0${String(int(1, 999999)).padStart(6, "0")}`;
    const info = lookupIfsc(ifsc);
    const pending = i === BENEFICIARY_NAMES.length - 1;
    return {
      id: `b${i + 1}`,
      name,
      type: name.includes("(Driver)") ? "Driver" : "Vendor",
      accountNumber: String(int(10, 99)) + String(int(1000000000, 9999999999)),
      ifsc,
      bankName: info.bank,
      branch: info.branch,
      status: pending ? "pending" : "verified",
      verifiedName: pending ? null : name.replace(/\s*\(.*\)$/, "").toUpperCase(),
      addedBy: i % 3 === 0 ? "u3" : "u1",
      createdAt: at(80 - i, 14 * 60 + i).toISOString(),
    };
  });

  // ---- Transactions: numbered TXNyyyymmddNNNNN ----
  const verified = beneficiaries.filter((b) => b.status === "verified");
  const drivers = verified.filter((b) => b.type === "Driver");
  const vendors = verified.filter((b) => b.type === "Vendor");
  const actors = users.filter((u) => u.status === "active");
  const raw = [];
  for (let d = 29; d >= 0; d--) {
    const n = int(10, 18);
    for (let k = 0; k < n; k++) {
      let minute;
      if (d === 0) {
        const lo = nowMinutes > 600 ? 540 : 10;
        if (nowMinutes - 5 <= lo) continue;
        minute = int(lo, nowMinutes - 5);
      } else minute = int(540, 1140);
      const vendor = rnd() < 0.3;
      const beneficiary = pick(vendor ? vendors : drivers);
      const amount = Math.round((vendor ? int(20000, 420000) : int(3000, 60000)) / 50) * 50;
      const mode = amount > 200000 ? (rnd() < 0.6 ? "NEFT" : "IMPS") : rnd() < 0.75 ? "IMPS" : "NEFT";
      const actor = pick(actors.filter((u) => u.perTxnLimit >= amount));
      const r = rnd();
      const status = r < 0.03 ? "FAILED" : r < 0.04 && d > 2 ? "REVERSED" : "SUCCESS";
      raw.push({ createdAt: at(d, minute), amount, mode, status, beneficiary, actor, remarks: pick(vendor ? REMARKS_VENDOR : REMARKS_DRIVER) });
    }
  }
  raw.sort((a, b) => a.createdAt - b.createdAt);
  // The latest few payouts of today are still awaiting bank confirmation.
  raw.filter((t) => t.createdAt >= today).slice(-2).forEach((t) => (t.status = "PROCESSING"));

  const seqByDay = {};
  const transactions = raw.map((t) => {
    const key = dayKey(t.createdAt).replace(/-/g, "");
    seqByDay[key] = (seqByDay[key] || 0) + 1;
    const fees = calcFees(settings, t.amount, t.mode);
    const created = t.createdAt.getTime();
    const history = [
      { status: "CREATED", at: new Date(created).toISOString() },
      { status: "PROCESSING", at: new Date(created + 2000).toISOString() },
    ];
    let utr = null;
    let bankResponse = { code: "PENDING", message: "Awaiting confirmation from beneficiary bank" };
    if (t.status === "SUCCESS" || t.status === "REVERSED") {
      utr = makeUtr(t.mode, t.createdAt, rnd);
      const done = created + (t.mode === "IMPS" ? int(5, 40) * 1000 : int(20, 55) * 60000);
      history.push({ status: "SUCCESS", at: new Date(Math.min(done, now.getTime() - 1000)).toISOString() });
      bankResponse = { code: "00", message: "Transaction successful" };
      if (t.status === "REVERSED") {
        history.push({ status: "REVERSED", at: new Date(Math.min(done + int(1, 2) * 86400000, now.getTime() - 1000)).toISOString() });
        bankResponse = { code: "R03", message: "Returned by beneficiary bank – account closed" };
      }
    } else if (t.status === "FAILED") {
      history.push({ status: "FAILED", at: new Date(created + int(8, 50) * 1000).toISOString() });
      bankResponse = pick(FAIL_REASONS);
    }
    return {
      id: `TXN${key}${String(seqByDay[key]).padStart(5, "0")}`,
      beneficiaryId: t.beneficiary.id,
      beneficiary: { name: t.beneficiary.name, accountNumber: t.beneficiary.accountNumber, ifsc: t.beneficiary.ifsc, bankName: t.beneficiary.bankName },
      ...fees,
      mode: t.mode,
      status: t.status,
      utr,
      bankResponse,
      remarks: t.remarks,
      createdBy: t.actor.id,
      createdAt: new Date(created).toISOString(),
      updatedAt: history[history.length - 1].at,
      history,
    };
  });

  // ---- Funds + ledger: Admin tops up the wallet before it runs low, then every movement is posted ----
  const ledger = [];
  const funds = [];
  let seq = 0;
  let balance = 0;
  const post = (when, type, amount, ref, narration) => {
    ledger.push({ id: `L${String(++seq).padStart(6, "0")}`, at: new Date(when).toISOString(), type, amount: round2(amount), ref, narration });
    balance = round2(balance + amount);
  };
  const addFund = (when, amount) => {
    const f = {
      id: `FUND${String(funds.length + 1).padStart(5, "0")}`,
      amount,
      utr: `${pick(["HDFCR", "SBINR", "UTIBR"])}${int(10000000000, 99999999999)}`,
      mode: "RTGS",
      transferDate: dayKey(when),
      source: "Main operating account – HDFC Bank ****4417",
      addedBy: pick(["u1", "u2"]),
      addedAt: new Date(when).toISOString(),
      note: "Transferred to payout account",
    };
    funds.push(f);
    post(when, "DEPOSIT", amount, f.id, `Funds added via ${f.mode} · UTR ${f.utr}`);
  };
  addFund(at(30, 9 * 60), 3000000);
  for (let d = 29; d >= 0; d--) {
    const dk = dayKey(addDays(today, -d));
    const dayTx = transactions.filter((t) => dayKey(t.createdAt) === dk);
    const need = dayTx.reduce((s, t) => s + t.total, 0);
    if (need > 0 && balance < need * 1.5) {
      const first = new Date(dayTx[0].createdAt);
      addFund(new Date(Math.max(first.getTime() - 40 * 60000, at(d, 5).getTime())), Math.ceil((need * 3 - balance) / 500000) * 500000);
    }
    for (const t of dayTx) {
      post(t.createdAt, "PAYOUT", -t.amount, t.id, `${t.mode} payout to ${t.beneficiary.name}`);
      post(t.createdAt, "BANK_FEE", -t.bankFee, t.id, `${t.mode} bank fee`);
      const refundAt = t.history.find((h) => h.status === "FAILED" || h.status === "REVERSED")?.at;
      if (refundAt) post(refundAt, "REFUND", t.total, t.id, t.status === "FAILED" ? "Refund – payout failed" : "Refund – payout returned by bank");
    }
  }
  ledger.sort((a, b) => a.at.localeCompare(b.at));

  // ---- Audit trail ----
  const audit = [];
  const log = (when, actorId, action, detail) => {
    const actor = users.find((u) => u.id === actorId);
    audit.push({ id: `A${audit.length + 1}`, at: new Date(when).toISOString(), actorId, actorName: actor?.name || "System", action, detail, ip: `103.${int(10, 250)}.${int(1, 254)}.${int(1, 254)}` });
  };
  const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  users.filter((u) => u.id !== "u1").forEach((u) => log(u.createdAt, "u1", "user_created", `${u.name} (${u.role === "admin" ? "Admin" : "User"}) · ${rupees(u.perTxnLimit)} / payout, ${rupees(u.dailyLimit)} / day`));
  log(at(40, 16 * 60), "u1", "user_updated", "Deepak Yadav deactivated");
  beneficiaries.filter((b) => new Date(b.createdAt) > addDays(today, -30)).forEach((b) => log(b.createdAt, b.addedBy, "beneficiary_added", `${b.name} · ${b.bankName}`));
  funds.forEach((f) => log(f.addedAt, f.addedBy, "wallet_credited", `${rupees(f.amount)} added via ${f.mode} · UTR ${f.utr}`));
  transactions
    .filter((t) => new Date(t.createdAt) > addDays(today, -6))
    .forEach((t) => {
      log(t.createdAt, t.createdBy, "payout_initiated", `${t.id} · ${rupees(t.amount)} ${t.mode} to ${t.beneficiary.name}`);
      if (t.status === "FAILED") log(t.updatedAt, null, "payout_failed", `${t.id} · ${t.bankResponse.code} · ${rupees(t.total)} refunded to wallet`);
    });
  log(at(9, 11 * 60), "u1", "settings_updated", "Company daily limit set to ₹50,00,000");
  for (let d = 6; d >= 0; d--) {
    if (d === 0 && nowMinutes < 541) break;
    actors.forEach((u) => rnd() < 0.75 && log(at(d, int(500, d === 0 ? Math.min(600, nowMinutes - 1) : 600)), u.id, "user_login", u.mfa ? "Signed in with 2FA" : "Signed in"));
  }
  audit.sort((a, b) => b.at.localeCompare(a.at));

  return { version: 2, seedDate: dayKey(now), company: { ...COMPANY }, settings, users, beneficiaries, transactions, funds, ledger, audit };
}
