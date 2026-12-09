import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEMO_PASSWORD, FAIL_REASONS, generateDemoData, makeUtr } from "./generator";
import { calcFees } from "../utils/fees";
import { payoutChecks } from "../utils/payoutRules";
import { dayKey, round2 } from "../utils/format";

const DB_KEY = "paynest-single-v2";
const SESSION_KEY = "paynest-session-v2";

function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY));
    // Demo data is regenerated each day so dashboards always show "today".
    if (saved?.version === 2 && saved.seedDate === dayKey(new Date())) return saved;
  } catch {
    /* ignore corrupt storage */
  }
  return generateDemoData();
}

const StoreContext = createContext(null);
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nowIso = () => new Date().toISOString();
const randomIp = () => `103.${20 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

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

  const audit = (next, actor, action, detail) => {
    next.audit = [{ id: uid("A"), at: nowIso(), actorId: actor?.id || null, actorName: actor?.name || "System", action, detail, ip: randomIp() }, ...next.audit];
  };
  const post = (next, type, amount, ref, narration) => {
    next.ledger = [...next.ledger, { id: uid("L"), at: nowIso(), type, amount: round2(amount), ref, narration }];
  };

  const balance = useMemo(() => round2(db.ledger.reduce((s, e) => s + e.amount, 0)), [db.ledger]);

  // ---------------- Auth ----------------
  const login = useCallback((email, password) => {
    const u = dbRef.current.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || password !== DEMO_PASSWORD) return { ok: false, error: "Invalid email or password." };
    if (u.status !== "active") return { ok: false, error: "This user has been deactivated. Contact your Admin." };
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

  // ---------------- Users ----------------
  const createUser = useCallback((data) => {
    mutate((n) => {
      n.users = [...n.users, { id: uid("u"), status: "active", createdAt: nowIso(), lastLoginAt: null, ...data }];
      audit(n, user, "user_created", `${data.name} (${data.role === "admin" ? "Admin" : "User"}) · invite sent to ${data.email}`);
    });
  }, [mutate, user]);

  const updateUser = useCallback((id, patch, detail) => {
    mutate((n) => {
      n.users = n.users.map((u) => (u.id === id ? { ...u, ...patch } : u));
      audit(n, user, "user_updated", detail);
    });
  }, [mutate, user]);

  // ---------------- Beneficiaries ----------------
  const addBeneficiaries = useCallback((list, source = "manual") => {
    mutate((n) => {
      const created = list.map((b) => ({ id: uid("b"), addedBy: user.id, createdAt: nowIso(), ...b }));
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

  // ---------------- Wallet ----------------
  // Admin records a transfer from the company's main account into the dedicated payout account.
  const addFunds = useCallback((data) => {
    mutate((n) => {
      const id = `FUND${String(n.funds.length + 1).padStart(5, "0")}`;
      n.funds = [{ id, addedBy: user.id, addedAt: nowIso(), ...data }, ...n.funds];
      post(n, "DEPOSIT", data.amount, id, `Funds added via ${data.mode} · UTR ${data.utr}`);
      audit(n, user, "wallet_credited", `${rupees(data.amount)} added via ${data.mode} · UTR ${data.utr}`);
    });
  }, [mutate, user]);

  // ---------------- Payouts ----------------
  const settle = useCallback((txnId, fail) => {
    mutate((n) => {
      const t = n.transactions.find((x) => x.id === txnId);
      if (!t || t.status !== "PROCESSING") return;
      const at = nowIso();
      const reason = FAIL_REASONS[Math.floor(Math.random() * FAIL_REASONS.length)];
      const updated = fail
        ? { ...t, status: "FAILED", bankResponse: reason, updatedAt: at, history: [...t.history, { status: "FAILED", at }] }
        : { ...t, status: "SUCCESS", utr: makeUtr(t.mode, new Date()), bankResponse: { code: "00", message: "Transaction successful" }, updatedAt: at, history: [...t.history, { status: "SUCCESS", at }] };
      n.transactions = n.transactions.map((x) => (x.id === txnId ? updated : x));
      if (fail) {
        post(n, "REFUND", t.total, t.id, "Refund – payout failed");
        audit(n, null, "payout_failed", `${t.id} · ${reason.code} · ${rupees(t.total)} refunded to wallet`);
      } else audit(n, null, "payout_success", `${t.id} · UTR ${updated.utr}`);
    });
  }, [mutate]);

  const createPayout = useCallback(({ beneficiaryId, amount, mode, remarks, simulateFailure }) => {
    const cur = dbRef.current;
    const beneficiary = cur.beneficiaries.find((b) => b.id === beneficiaryId);
    const failedCheck = payoutChecks({ db: cur, user, beneficiary, amount, mode, balance }).find((c) => !c.ok);
    if (failedCheck) return { ok: false, error: `${failedCheck.label}: ${failedCheck.detail}` };

    const fees = calcFees(cur.settings, amount, mode);
    const key = dayKey(new Date()).replace(/-/g, "");
    const seq = cur.transactions.filter((t) => t.id.startsWith(`TXN${key}`)).length + 1;
    const id = `TXN${key}${String(seq).padStart(5, "0")}`;
    const at = nowIso();
    mutate((n) => {
      n.transactions = [
        ...n.transactions,
        {
          id,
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
        },
      ];
      post(n, "PAYOUT", -fees.amount, id, `${mode} payout to ${beneficiary.name}`);
      post(n, "BANK_FEE", -fees.bankFee, id, `${mode} bank fee`);
      audit(n, user, "payout_initiated", `${id} · ${rupees(fees.amount)} ${mode} to ${beneficiary.name}`);
    });
    // Simulated bank round-trip: CREATED → PROCESSING (request accepted) → SUCCESS / FAILED (bank callback)
    setTimeout(() => {
      mutate((n) => {
        n.transactions = n.transactions.map((x) => (x.id === id ? { ...x, status: "PROCESSING", bankResponse: { code: "ACCEPTED", message: "Request accepted by bank" }, updatedAt: nowIso(), history: [...x.history, { status: "PROCESSING", at: nowIso() }] } : x));
      });
    }, 1200);
    setTimeout(() => settle(id, simulateFailure), mode === "IMPS" ? 3500 : 5500);
    return { ok: true, id };
  }, [mutate, user, balance, settle]);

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

  const resetDemo = useCallback(() => setDb(generateDemoData()), []);

  const value = {
    db,
    user,
    company: db.company,
    balance,
    isAdmin: user?.role === "admin",
    userById: (id) => db.users.find((u) => u.id === id),
    login,
    completeLogin,
    logout,
    createUser,
    updateUser,
    addBeneficiaries,
    verifyBeneficiary,
    removeBeneficiary,
    addFunds,
    createPayout,
    checkStatus,
    updateSettings,
    resetDemo,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
