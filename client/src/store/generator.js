// Deterministic demo data, generated relative to "today" so the prototype always looks current.
// Every wallet balance is derived from ledger entries (double-entry style), never stored directly.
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

export const SETTINGS = {
  bankFees: { IMPS: 5, NEFT: 3 },
  modeLimits: { IMPS: 500000, NEFT: 10000000 },
  ownerAccount: {
    name: "PayNest Technologies Pvt Ltd",
    bank: "Partner Bank (demo)",
    branch: "Bandra Kurla Complex, Mumbai",
    accountNumber: "500100987654321",
    ifsc: "PRTN0000101",
    type: "Current account (pooled payout account)",
  },
  bank: {
    provider: "Partner Bank – Corporate API Banking",
    environment: "sandbox",
    status: "connected",
    baseUrl: "https://sandbox.partnerbank.example/api/v1",
    clientId: "pn_sbx_7f3c9a21d4",
    authMethod: "OAuth 2.0 client credentials + RSA-SHA256 request signing",
    tokenExpiryMinutes: 30,
    webhookUrl: "https://api.paynest.example/webhooks/bank",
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
  { name: "Transaction enquiry", method: "POST", path: "/payouts/enquiry" },
  { name: "Webhook callback (inbound)", method: "POST", path: "/webhooks/bank" },
];

const COMPANIES = [
  { id: "c0", name: "PayNest Technologies", legalName: "PayNest Technologies Pvt Ltd", type: "owner", fee: { type: "percent", value: 0 }, city: "Mumbai", pan: "AAJCP4821K", gstin: "27AAJCP4821K1Z5", limits: { daily: 10000000, perTxn: 500000 }, since: 120 },
  { id: "c1", name: "Sharma Logistics", legalName: "Sharma Logistics Pvt Ltd", type: "tenant", fee: { type: "percent", value: 0.6 }, city: "Delhi", pan: "AAKCS7310M", gstin: "07AAKCS7310M1Z2", limits: { daily: 5000000, perTxn: 500000 }, since: 95 },
  { id: "c2", name: "GreenLeaf Agro Foods", legalName: "GreenLeaf Agro Foods LLP", type: "tenant", fee: { type: "percent", value: 0.8 }, city: "Pune", pan: "AAPFG2290Q", gstin: "27AAPFG2290Q1ZT", limits: { daily: 3000000, perTxn: 300000 }, since: 80 },
  { id: "c3", name: "Metro Staffing Solutions", legalName: "Metro Staffing Solutions Pvt Ltd", type: "tenant", fee: { type: "fixed", value: 10 }, city: "Bengaluru", pan: "AAHCM5512R", gstin: "29AAHCM5512R1ZK", limits: { daily: 4000000, perTxn: 200000 }, since: 64 },
  { id: "c4", name: "Apex Insurance Brokers", legalName: "Apex Insurance Brokers Ltd", type: "tenant", fee: { type: "percent", value: 0.5 }, city: "Kolkata", pan: "AACCA9034E", gstin: "19AACCA9034E1ZB", limits: { daily: 6000000, perTxn: 500000 }, since: 41 },
  { id: "c5", name: "Kaveri Textiles", legalName: "Kaveri Textiles Pvt Ltd", type: "tenant", fee: { type: "percent", value: 0.7 }, city: "Coimbatore", pan: "AADCK6617L", gstin: "33AADCK6617L1Z0", limits: { daily: 2000000, perTxn: 200000 }, since: 35, suspendedDaysAgo: 12 },
];

const USERS = [
  { id: "u0", companyId: "c0", name: "Arjun Mehta", email: "superadmin@paynest.in", role: "super_admin", mfa: true },
  { id: "u1", companyId: "c0", name: "Priya Nair", email: "finance@paynest.in", role: "company_admin" },
  { id: "u2", companyId: "c1", name: "Rohit Sharma", email: "rohit@sharmalogistics.in", role: "company_admin", mfa: true },
  { id: "u3", companyId: "c1", name: "Neha Verma", email: "neha@sharmalogistics.in", role: "company_user", perTxn: 100000, daily: 1000000 },
  { id: "u4", companyId: "c1", name: "Imran Ali", email: "imran@sharmalogistics.in", role: "company_user", perTxn: 50000, daily: 500000, canBeneficiary: false },
  { id: "u5", companyId: "c2", name: "Kavita Rao", email: "kavita@greenleafagro.in", role: "company_admin" },
  { id: "u6", companyId: "c2", name: "Suresh Patil", email: "suresh@greenleafagro.in", role: "company_user", perTxn: 200000, daily: 1500000 },
  { id: "u7", companyId: "c3", name: "Vikram Singh", email: "vikram@metrostaffing.in", role: "company_admin" },
  { id: "u8", companyId: "c3", name: "Anjali Gupta", email: "anjali@metrostaffing.in", role: "company_user", perTxn: 100000, daily: 2000000 },
  { id: "u9", companyId: "c3", name: "Deepak Yadav", email: "deepak@metrostaffing.in", role: "company_user", perTxn: 50000, daily: 500000, status: "inactive" },
  { id: "u10", companyId: "c4", name: "Meera Iyer", email: "meera@apexinsure.in", role: "company_admin" },
  { id: "u11", companyId: "c5", name: "Farhan Qureshi", email: "farhan@kaveritextiles.in", role: "company_admin" },
];

const BENEFICIARY_NAMES = {
  c0: ["Cloudline Hosting Pvt Ltd", "Rakesh Kumar (Contractor)", "Sunita Devi", "BrightPath Marketing", "Nikhil Joshi", "Ananya Bose", "Office Spaces LLP", "Harish Menon"],
  c1: ["Ramesh Yadav (Driver)", "Sanjay Kumar (Driver)", "Baldev Singh (Driver)", "Mahesh Transport Co", "Highway Fuels", "Prakash Tyres", "Gopal Mishra (Driver)", "Lakhan Pal (Driver)", "Shiv Shakti Carriers", "Vinod Chauhan (Driver)", "Jagdish Prasad (Driver)", "Om Sai Loaders", "Mukesh Thakur (Driver)", "Raju Verma (Driver)"],
  c2: ["Shankar Patil (Farmer)", "Dnyaneshwar More (Farmer)", "Vaishali Jadhav (Farmer)", "Kisan Seva Kendra", "Ganesh Shinde (Farmer)", "Sakharam Pawar (Farmer)", "Maharashtra Cold Chain", "Bhausaheb Kale (Farmer)", "Rekha Gaikwad (Farmer)", "Agro Packaging Works", "Tukaram Bhosale (Farmer)"],
  c3: ["Aditya Kulkarni", "Pooja Hegde", "Karthik Reddy", "Sneha Nair", "Rahul Desai", "Divya Menon", "Manoj Gowda", "Swati Pillai", "Abhishek Rao", "Lakshmi Narayan", "Farah Khan", "Siddharth Jain", "Meghana Shetty", "Varun Bhat", "Nisha Fernandes", "Tarun Sinha"],
  c4: ["Amitabh Ghosh (Claim)", "Ritu Chatterjee (Claim)", "Sourav Banerjee (Claim)", "Moumita Das (Claim)", "City Hospital Kolkata", "Arijit Sen (Claim)", "Anirban Roy (Claim)", "Rupa Mukherjee (Claim)", "Life Care Diagnostics", "Debashish Paul (Claim)"],
  c5: ["Murugan Weavers", "Selvi Textiles", "Ramasamy K", "Coimbatore Dyeing Works", "Kannan P", "Valli Spinning Mills"],
};

const BANK_CODES = ["SBIN", "HDFC", "ICIC", "UTIB", "PUNB", "KKBK", "BARB", "CNRB", "UBIN", "IDIB", "YESB", "INDB", "BKID"];

// Payout pattern per company: [min txns/day, max txns/day, min amount, max amount]
const ACTIVITY = { c0: [0, 2, 20000, 200000], c1: [6, 12, 5000, 150000], c2: [4, 9, 10000, 250000], c3: [8, 15, 8000, 60000], c4: [3, 7, 15000, 300000], c5: [2, 5, 10000, 120000] };

export const FAIL_REASONS = [
  { code: "ACCOUNT_NOT_FOUND", message: "Beneficiary account does not exist" },
  { code: "BANK_TIMEOUT", message: "Beneficiary bank did not respond in time" },
  { code: "ACCOUNT_FROZEN", message: "Beneficiary account is blocked or frozen" },
];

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

  const primaryUser = (cid) => USERS.find((u) => u.companyId === cid && u.role !== "super_admin");
  const companies = COMPANIES.map((c) => ({
    id: c.id,
    name: c.name,
    legalName: c.legalName,
    type: c.type,
    status: c.suspendedDaysAgo ? "suspended" : "active",
    fee: c.fee,
    limits: { ...c.limits, modes: ["IMPS", "NEFT"] },
    pan: c.pan,
    gstin: c.gstin,
    address: `${c.city}, India`,
    contactName: primaryUser(c.id).name,
    contactEmail: primaryUser(c.id).email,
    contactPhone: `+91 9${int(100000000, 999999999)}`,
    onboardedAt: at(c.since, 11 * 60).toISOString(),
  }));

  const users = USERS.map((u) => ({
    id: u.id,
    companyId: u.companyId,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status || "active",
    mfa: !!u.mfa,
    perTxnLimit: u.perTxn ?? (u.role === "company_user" ? 100000 : 500000),
    dailyLimit: u.daily ?? (u.role === "company_user" ? 1000000 : 5000000),
    permissions: { payout: true, beneficiary: u.canBeneficiary !== false },
    createdAt: at(COMPANIES.find((c) => c.id === u.companyId).since - 1, 12 * 60).toISOString(),
    lastLoginAt: at(int(0, 2), int(9 * 60, 10 * 60)).toISOString(),
  }));

  const beneficiaries = [];
  for (const c of COMPANIES) {
    BENEFICIARY_NAMES[c.id].forEach((name, i) => {
      const ifsc = `${pick(BANK_CODES)}0${String(int(1, 999999)).padStart(6, "0")}`;
      const info = lookupIfsc(ifsc);
      const pending = c.id === "c1" && i === BENEFICIARY_NAMES[c.id].length - 1;
      beneficiaries.push({
        id: `b_${c.id}_${i}`,
        companyId: c.id,
        name,
        accountNumber: String(int(10, 99)) + String(int(1000000000, 9999999999)),
        ifsc,
        bankName: info.bank,
        branch: info.branch,
        status: pending ? "pending" : "verified",
        verifiedName: pending ? null : name.replace(/\s*\(.*\)$/, "").toUpperCase(),
        addedBy: primaryUser(c.id).id,
        createdAt: at(c.since - 1, 14 * 60 + i).toISOString(),
      });
    });
  }

  // ---- Transactions: generated per company, then sorted and numbered TXNyyyymmddNNNNN ----
  const rawTxns = [];
  for (const c of COMPANIES) {
    const [minN, maxN, minA, maxA] = ACTIVITY[c.id];
    const bens = beneficiaries.filter((b) => b.companyId === c.id && b.status === "verified");
    const actors = users.filter((u) => u.companyId === c.id && u.role !== "super_admin" && u.status === "active");
    for (let d = Math.min(29, c.since - 1); d >= 0; d--) {
      if (c.suspendedDaysAgo && d < c.suspendedDaysAgo) continue;
      const n = int(minN, maxN);
      for (let k = 0; k < n; k++) {
        let minute;
        if (d === 0) {
          const lo = nowMinutes > 600 ? 540 : 10;
          if (nowMinutes - 5 <= lo) continue;
          minute = int(lo, nowMinutes - 5);
        } else minute = int(540, 1140);
        const amount = Math.round(int(minA, maxA) / 50) * 50;
        const mode = amount > 200000 ? (rnd() < 0.6 ? "NEFT" : "IMPS") : rnd() < 0.72 ? "IMPS" : "NEFT";
        const r = rnd();
        const status = r < 0.03 ? "FAILED" : r < 0.04 && d > 2 ? "REVERSED" : "SUCCESS";
        rawTxns.push({ companyId: c.id, createdAt: at(d, minute), amount, mode, status, beneficiary: pick(bens), actor: pick(actors) });
      }
    }
  }
  rawTxns.sort((a, b) => a.createdAt - b.createdAt);
  // The latest few payouts of today are still awaiting bank confirmation.
  rawTxns
    .filter((t) => t.createdAt >= today && (t.companyId === "c1" || t.companyId === "c3"))
    .slice(-3)
    .forEach((t) => (t.status = "PROCESSING"));

  const seqByDay = {};
  const transactions = rawTxns.map((t) => {
    const key = dayKey(t.createdAt).replace(/-/g, "");
    seqByDay[key] = (seqByDay[key] || 0) + 1;
    const company = COMPANIES.find((c) => c.id === t.companyId);
    const fees = calcFees(company, settings, t.amount, t.mode);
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
      companyId: t.companyId,
      beneficiaryId: t.beneficiary.id,
      beneficiary: { name: t.beneficiary.name, accountNumber: t.beneficiary.accountNumber, ifsc: t.beneficiary.ifsc, bankName: t.beneficiary.bankName },
      amount: fees.amount,
      mode: t.mode,
      bankFee: fees.bankFee,
      platformFee: fees.platformFee,
      total: fees.total,
      status: t.status,
      utr,
      bankResponse,
      remarks: pick(["Vendor payment", "Salary", "Trip advance", "Claim settlement", "Invoice settlement", "Reimbursement", "Procurement payment"]),
      createdBy: t.actor.id,
      createdAt: new Date(created).toISOString(),
      updatedAt: history[history.length - 1].at,
      history,
    };
  });

  // ---- Deposits + ledger: top up each wallet before the day's payouts, then post every movement ----
  const ledger = [];
  const deposits = [];
  let ledgerSeq = 0;
  let depSeq = 0;
  const post = (companyId, when, type, amount, ref, narration) =>
    ledger.push({ id: `L${String(++ledgerSeq).padStart(6, "0")}`, companyId, at: new Date(when).toISOString(), type, amount: round2(amount), ref, narration });
  const depositUtr = () => `${pick(["HDFCR", "SBINR", "UTIBR", "ICICR"])}${int(10000000000, 99999999999)}`;

  for (const c of COMPANIES) {
    const own = transactions.filter((t) => t.companyId === c.id);
    const admin = primaryUser(c.id);
    let balance = 0;
    const startDay = Math.min(30, c.since);
    const addDeposit = (when, amount) => {
      const dep = {
        id: `DEP${String(++depSeq).padStart(5, "0")}`,
        companyId: c.id,
        amount,
        utr: depositUtr(),
        mode: amount >= 200000 ? "RTGS" : "NEFT",
        depositDate: dayKey(when),
        status: "credited",
        submittedBy: admin.id,
        submittedAt: new Date(when.getTime() - 30 * 60000).toISOString(),
        verifiedBy: "u0",
        verifiedAt: when.toISOString(),
        note: "Matched with bank statement",
      };
      deposits.push(dep);
      post(c.id, when, "DEPOSIT", amount, dep.id, `Funds received via ${dep.mode} · UTR ${dep.utr}`);
      balance += amount;
    };
    addDeposit(at(startDay, 10 * 60), c.type === "owner" ? 1500000 : 1000000);
    for (let d = startDay - 1; d >= 0; d--) {
      const dk = dayKey(addDays(today, -d));
      const dayTx = own.filter((t) => dayKey(t.createdAt) === dk);
      const need = dayTx.reduce((s, t) => s + t.total, 0);
      if (need > 0 && balance < need * 1.6) {
        const first = new Date(dayTx[0].createdAt);
        addDeposit(new Date(Math.max(first.getTime() - 30 * 60000, at(d, 5).getTime())), Math.ceil((need * 3 - balance) / 100000) * 100000);
      }
      for (const t of dayTx) {
        post(c.id, t.createdAt, "PAYOUT", -t.amount, t.id, `${t.mode} payout to ${t.beneficiary.name}`);
        post(c.id, t.createdAt, "BANK_FEE", -t.bankFee, t.id, `${t.mode} bank fee`);
        if (t.platformFee > 0) post(c.id, t.createdAt, "PLATFORM_FEE", -t.platformFee, t.id, "Platform transaction fee");
        balance -= t.total;
        const refundAt = t.history.find((h) => h.status === "FAILED" || h.status === "REVERSED")?.at;
        if (refundAt) {
          post(c.id, refundAt, "REFUND", t.total, t.id, t.status === "FAILED" ? "Refund – payout failed" : "Refund – payout returned by bank");
          balance += t.total;
        }
      }
    }
  }
  // Deposit intimations still waiting for Super Admin verification
  for (const [cid, amount] of [["c2", 1500000], ["c3", 2500000]]) {
    const when = new Date(Math.max(now.getTime() - 50 * 60000, today.getTime() + 60000));
    deposits.push({ id: `DEP${String(++depSeq).padStart(5, "0")}`, companyId: cid, amount, utr: depositUtr(), mode: "RTGS", depositDate: dayKey(now), status: "pending", submittedBy: primaryUser(cid).id, submittedAt: when.toISOString(), verifiedBy: null, verifiedAt: null, note: "" });
  }
  ledger.sort((a, b) => a.at.localeCompare(b.at));

  // ---- Audit trail ----
  const audit = [];
  const log = (when, actorId, action, detail, companyId) => {
    const actor = users.find((u) => u.id === actorId);
    audit.push({ id: `A${audit.length + 1}`, at: new Date(when).toISOString(), actorId, actorName: actor?.name || "System", companyId: companyId ?? actor?.companyId ?? null, action, detail, ip: `103.${int(10, 250)}.${int(1, 254)}.${int(1, 254)}` });
  };
  const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  companies.filter((c) => c.type === "tenant").forEach((c) => log(c.onboardedAt, "u0", "company_onboarded", `${c.legalName} onboarded · fee ${c.fee.type === "percent" ? `${c.fee.value}%` : rupees(c.fee.value)} per payout`, c.id));
  users
    .filter((u) => u.role !== "super_admin")
    .forEach((u) => log(u.createdAt, u.role === "company_admin" ? "u0" : primaryUser(u.companyId).id, "user_created", `${u.name} (${u.role === "company_admin" ? "Company Admin" : "Company User"})`, u.companyId));
  beneficiaries.forEach((b) => log(b.createdAt, b.addedBy, "beneficiary_added", `${b.name} · ${b.bankName}`, b.companyId));
  deposits.forEach((d) => {
    log(d.submittedAt, d.submittedBy, "deposit_submitted", `${rupees(d.amount)} via ${d.mode} · UTR ${d.utr}`, d.companyId);
    if (d.status === "credited") log(d.verifiedAt, "u0", "wallet_credited", `${rupees(d.amount)} credited against ${d.id}`, d.companyId);
  });
  transactions
    .filter((t) => new Date(t.createdAt) > addDays(today, -6))
    .forEach((t) => log(t.createdAt, t.createdBy, "payout_initiated", `${t.id} · ${rupees(t.amount)} ${t.mode} to ${t.beneficiary.name}`, t.companyId));
  log(at(12, 16 * 60), "u0", "company_suspended", "Kaveri Textiles Pvt Ltd suspended – KYC re-verification pending", "c5");
  for (let d = 6; d >= 0; d--) {
    if (d === 0 && nowMinutes < 541) break;
    users.filter((u) => u.status === "active").forEach((u) => rnd() < 0.7 && log(at(d, int(500, d === 0 ? Math.min(600, nowMinutes - 1) : 600)), u.id, "user_login", u.mfa ? "Signed in with 2FA" : "Signed in", u.companyId));
  }
  audit.sort((a, b) => b.at.localeCompare(a.at));

  return { version: 1, seedDate: dayKey(now), settings, companies, users, beneficiaries, transactions, deposits, ledger, audit };
}
