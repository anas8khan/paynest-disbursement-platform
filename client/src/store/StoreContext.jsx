import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEMO_PASSWORD, FAIL_REASONS, generateDemoData, makeUtr } from "./generator";
import { calcFees } from "../utils/fees";
import { payoutChecks } from "../utils/payoutRules";
import { dayKey, round2 } from "../utils/format";

const DB_KEY = "paynest-demo-v1";
const SESSION_KEY = "paynest-session";

function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY));
    // Demo data is regenerated each day so dashboards always show "today".
    if (saved?.version === 1 && saved.seedDate === dayKey(new Date())) return saved;
  } catch {
    /* ignore corrupt storage */
  }
  return generateDemoData();
}

const StoreContext = createContext(null);
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nowIso = () => new Date().toISOString();
const randomIp = () => `103.${20 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

export function StoreProvider({ children }) {
  const [db, setDb] = useState(loadDb);
  const [userId, setUserId] = useState(() => sessionStorage.getItem(SESSION_KEY));
  const dbRef = useRef(db);
  dbRef.current = db;

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
      } catch {
        /* storage full or blocked – demo still works in memory */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [db]);

  const user = db.users.find((u) => u.id === userId) || null;

  // recipe(next) mutates a shallow copy; arrays must be replaced, not mutated in place.
  const mutate = useCallback((recipe) => setDb((prev) => {
    const next = { ...prev };
    recipe(next);
    return next;
  }), []);

  const audit = (next, actor, action, detail, companyId) => {
    next.audit = [{ id: uid("A"), at: nowIso(), actorId: actor?.id || null, actorName: actor?.name || "System", companyId: companyId ?? actor?.companyId ?? null, action, detail, ip: randomIp() }, ...next.audit];
  };
  const post = (next, companyId, type, amount, ref, narration) => {
    next.ledger = [...next.ledger, { id: uid("L"), companyId, at: nowIso(), type, amount: round2(amount), ref, narration }];
  };

  const balances = useMemo(() => {
    const m = {};
    for (const e of db.ledger) m[e.companyId] = round2((m[e.companyId] || 0) + e.amount);
    return m;
  }, [db.ledger]);

  // ---------------- Auth ----------------
  const login = useCallback((email, password) => {
    const u = dbRef.current.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || password !== DEMO_PASSWORD) return { ok: false, error: "Invalid email or password." };
    if (u.status !== "active") return { ok: false, error: "This user has been deactivated. Contact your Company Admin." };
    const company = dbRef.current.companies.find((c) => c.id === u.companyId);
    if (u.role !== "super_admin" && company?.status !== "active") return { ok: false, error: `${company.name} is suspended. Contact the platform administrator.` };
    return { ok: true, user: u, needsOtp: u.mfa };
  }, []);

  const completeLogin = useCallback((id) => {
    sessionStorage.setItem(SESSION_KEY, id);
    setUserId(id);
    mutate((n) => {
      const u = n.users.find((x) => x.id === id);
      n.users = n.users.map((x) => (x.id === id ? { ...x, lastLoginAt: nowIso() } : x));
      audit(n, u, "user_login", u.mfa ? "Signed in with 2FA" : "Signed in");
    });
  }, [mutate]);

  const logout = useCallback(() => {
    const u = dbRef.current.users.find((x) => x.id === sessionStorage.getItem(SESSION_KEY));
    if (u) mutate((n) => audit(n, u, "user_logout", "Signed out · session token revoked"));
    sessionStorage.removeItem(SESSION_KEY);
    setUserId(null);
  }, [mutate]);

  // ---------------- Companies & users ----------------
  const createCompany = useCallback((data) => {
    const companyId = uid("c");
    const adminId = uid("u");
    mutate((n) => {
      n.companies = [...n.companies, { id: companyId, type: "tenant", status: "active", onboardedAt: nowIso(), ...data.company }];
      n.users = [...n.users, { id: adminId, companyId, name: data.admin.name, email: data.admin.email, role: "company_admin", status: "active", mfa: true, perTxnLimit: data.company.limits.perTxn, dailyLimit: data.company.limits.daily, permissions: { payout: true, beneficiary: true }, createdAt: nowIso(), lastLoginAt: null }];
      const fee = data.company.fee;
      audit(n, user, "company_onboarded", `${data.company.legalName} onboarded · fee ${fee.type === "percent" ? `${fee.value}%` : `₹${fee.value}`} per payout`, companyId);
      audit(n, user, "user_created", `${data.admin.name} (Company Admin) · invite sent to ${data.admin.email}`, companyId);
    });
    return companyId;
  }, [mutate, user]);

  const updateCompany = useCallback((id, patch, detail) => {
    mutate((n) => {
      n.companies = n.companies.map((c) => (c.id === id ? { ...c, ...patch } : c));
      const c = n.companies.find((x) => x.id === id);
      audit(n, user, patch.status ? (patch.status === "active" ? "company_activated" : "company_suspended") : "company_updated", detail || `${c.legalName} updated`, id);
    });
  }, [mutate, user]);

  const createUser = useCallback((data) => {
    mutate((n) => {
      n.users = [...n.users, { id: uid("u"), status: "active", mfa: false, createdAt: nowIso(), lastLoginAt: null, ...data }];
      audit(n, user, "user_created", `${data.name} (${data.role === "company_admin" ? "Company Admin" : "Company User"}) · invite sent to ${data.email}`, data.companyId);
    });
  }, [mutate, user]);

  const updateUser = useCallback((id, patch, detail) => {
    mutate((n) => {
      n.users = n.users.map((u) => (u.id === id ? { ...u, ...patch } : u));
      const u = n.users.find((x) => x.id === id);
      audit(n, user, "user_updated", detail || `${u.name} updated`, u.companyId);
    });
  }, [mutate, user]);

  // ---------------- Beneficiaries ----------------
  const addBeneficiaries = useCallback((list, source = "manual") => {
    mutate((n) => {
      const created = list.map((b) => ({ id: uid("b"), companyId: user.companyId, addedBy: user.id, createdAt: nowIso(), ...b }));
      n.beneficiaries = [...created, ...n.beneficiaries];
      if (source === "bulk") audit(n, user, "beneficiary_bulk_upload", `${created.length} beneficiaries imported from CSV`);
      else created.forEach((b) => audit(n, user, "beneficiary_added", `${b.name} · ${b.bankName}${b.status === "verified" ? " · verified" : ""}`));
    });
  }, [mutate, user]);

  const verifyBeneficiary = useCallback((id) => {
    mutate((n) => {
      n.beneficiaries = n.beneficiaries.map((b) => (b.id === id ? { ...b, status: "verified", verifiedName: b.name.replace(/\s*\(.*\)$/, "").toUpperCase() } : b));
      const b = n.beneficiaries.find((x) => x.id === id);
      audit(n, user, "beneficiary_verified", `${b.name} verified via penny-drop (₹1)`);
    });
  }, [mutate, user]);

  const removeBeneficiary = useCallback((id) => {
    mutate((n) => {
      const b = n.beneficiaries.find((x) => x.id === id);
      n.beneficiaries = n.beneficiaries.filter((x) => x.id !== id);
      audit(n, user, "beneficiary_removed", `${b.name} · ${b.bankName}`);
    });
  }, [mutate, user]);

  // ---------------- Deposits & wallet ----------------
  const submitDeposit = useCallback((data) => {
    mutate((n) => {
      const id = `DEP${String(n.deposits.length + 1).padStart(5, "0")}`;
      n.deposits = [{ id, companyId: user.companyId, status: "pending", submittedBy: user.id, submittedAt: nowIso(), verifiedBy: null, verifiedAt: null, note: "", ...data }, ...n.deposits];
      audit(n, user, "deposit_submitted", `₹${Number(data.amount).toLocaleString("en-IN")} via ${data.mode} · UTR ${data.utr}`);
    });
  }, [mutate, user]);

  const creditDeposit = useCallback((id, note = "Matched with bank statement") => {
    mutate((n) => {
      const d = n.deposits.find((x) => x.id === id);
      n.deposits = n.deposits.map((x) => (x.id === id ? { ...x, status: "credited", verifiedBy: user.id, verifiedAt: nowIso(), note } : x));
      post(n, d.companyId, "DEPOSIT", d.amount, d.id, `Funds received via ${d.mode} · UTR ${d.utr}`);
      audit(n, user, "wallet_credited", `₹${d.amount.toLocaleString("en-IN")} credited against ${d.id}`, d.companyId);
    });
  }, [mutate, user]);

  const rejectDeposit = useCallback((id, reason) => {
    mutate((n) => {
      const d = n.deposits.find((x) => x.id === id);
      n.deposits = n.deposits.map((x) => (x.id === id ? { ...x, status: "rejected", verifiedBy: user.id, verifiedAt: nowIso(), note: reason } : x));
      audit(n, user, "deposit_rejected", `${d.id} · ${reason}`, d.companyId);
    });
  }, [mutate, user]);

  const recordDeposit = useCallback((data) => {
    mutate((n) => {
      const id = `DEP${String(n.deposits.length + 1).padStart(5, "0")}`;
      n.deposits = [{ id, status: "credited", submittedBy: user.id, submittedAt: nowIso(), verifiedBy: user.id, verifiedAt: nowIso(), note: "Recorded by Super Admin", ...data }, ...n.deposits];
      post(n, data.companyId, "DEPOSIT", data.amount, id, `Funds received via ${data.mode} · UTR ${data.utr}`);
      audit(n, user, "wallet_credited", `₹${Number(data.amount).toLocaleString("en-IN")} credited against ${id}`, data.companyId);
    });
  }, [mutate, user]);

  // ---------------- Payouts ----------------
  const settle = useCallback((txnId, forceFail) => {
    mutate((n) => {
      const t = n.transactions.find((x) => x.id === txnId);
      if (!t || t.status !== "PROCESSING") return;
      const at = nowIso();
      const failed = forceFail;
      const reason = FAIL_REASONS[Math.floor(Math.random() * FAIL_REASONS.length)];
      const updated = failed
        ? { ...t, status: "FAILED", bankResponse: reason, updatedAt: at, history: [...t.history, { status: "FAILED", at }] }
        : { ...t, status: "SUCCESS", utr: makeUtr(t.mode, new Date()), bankResponse: { code: "00", message: "Transaction successful" }, updatedAt: at, history: [...t.history, { status: "SUCCESS", at }] };
      n.transactions = n.transactions.map((x) => (x.id === txnId ? updated : x));
      if (failed) {
        post(n, t.companyId, "REFUND", t.total, t.id, "Refund – payout failed");
        audit(n, null, "payout_failed", `${t.id} · ${reason.code} · ₹${t.total.toLocaleString("en-IN")} refunded to wallet`, t.companyId);
      } else audit(n, null, "payout_success", `${t.id} · UTR ${updated.utr}`, t.companyId);
    });
  }, [mutate]);

  const createPayout = useCallback(({ beneficiaryId, amount, mode, remarks, simulateFailure }) => {
    const cur = dbRef.current;
    const company = cur.companies.find((c) => c.id === user.companyId);
    const beneficiary = cur.beneficiaries.find((b) => b.id === beneficiaryId);
    const checks = payoutChecks({ db: cur, user, company, beneficiary, amount, mode, balance: balances[company.id] || 0 });
    const failedCheck = checks.find((c) => !c.ok);
    if (failedCheck) return { ok: false, error: `${failedCheck.label}: ${failedCheck.detail}` };

    const fees = calcFees(company, cur.settings, amount, mode);
    const key = dayKey(new Date()).replace(/-/g, "");
    const seq = cur.transactions.filter((t) => t.id.startsWith(`TXN${key}`)).length + 1;
    const id = `TXN${key}${String(seq).padStart(5, "0")}`;
    const at = nowIso();
    const txn = {
      id,
      companyId: company.id,
      beneficiaryId,
      beneficiary: { name: beneficiary.name, accountNumber: beneficiary.accountNumber, ifsc: beneficiary.ifsc, bankName: beneficiary.bankName },
      ...fees,
      mode,
      status: "CREATED",
      utr: null,
      bankResponse: { code: "PENDING", message: "Payout request created" },
      remarks: remarks || "",
      createdBy: user.id,
      createdAt: at,
      updatedAt: at,
      history: [{ status: "CREATED", at }],
    };
    mutate((n) => {
      n.transactions = [...n.transactions, txn];
      post(n, company.id, "PAYOUT", -fees.amount, id, `${mode} payout to ${beneficiary.name}`);
      post(n, company.id, "BANK_FEE", -fees.bankFee, id, `${mode} bank fee`);
      if (fees.platformFee > 0) post(n, company.id, "PLATFORM_FEE", -fees.platformFee, id, "Platform transaction fee");
      audit(n, user, "payout_initiated", `${id} · ₹${fees.amount.toLocaleString("en-IN")} ${mode} to ${beneficiary.name}`);
    });
    // Simulated bank round-trip: CREATED → PROCESSING (request accepted) → SUCCESS / FAILED (bank callback)
    setTimeout(() => {
      mutate((n) => {
        n.transactions = n.transactions.map((x) => (x.id === id ? { ...x, status: "PROCESSING", bankResponse: { code: "ACCEPTED", message: "Request accepted by bank" }, updatedAt: nowIso(), history: [...x.history, { status: "PROCESSING", at: nowIso() }] } : x));
      });
    }, 1200);
    setTimeout(() => settle(id, simulateFailure), mode === "IMPS" ? 3500 : 5500);
    return { ok: true, id };
  }, [mutate, user, balances, settle]);

  // "Check status" on a pending payout – simulates the bank's transaction status API.
  const checkStatus = useCallback((txnId) => {
    mutate((n) => audit(n, user, "status_enquiry", `${txnId} · transaction status API called`));
    setTimeout(() => settle(txnId, false), 1200);
  }, [mutate, settle, user]);

  const updateSettings = useCallback((patch, detail) => {
    mutate((n) => {
      n.settings = { ...n.settings, ...patch };
      audit(n, user, "settings_updated", detail);
    });
  }, [mutate, user]);

  const resetDemo = useCallback(() => {
    const fresh = generateDemoData();
    setDb(fresh);
    if (!fresh.users.some((u) => u.id === userId)) logout();
  }, [userId, logout]);

  const value = {
    db,
    user,
    company: user ? db.companies.find((c) => c.id === user.companyId) : null,
    balances,
    companyById: (id) => db.companies.find((c) => c.id === id),
    userById: (id) => db.users.find((u) => u.id === id),
    login,
    completeLogin,
    logout,
    createCompany,
    updateCompany,
    createUser,
    updateUser,
    addBeneficiaries,
    verifyBeneficiary,
    removeBeneficiary,
    submitDeposit,
    creditDeposit,
    rejectDeposit,
    recordDeposit,
    createPayout,
    checkStatus,
    updateSettings,
    resetDemo,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
