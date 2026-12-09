import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, CircleX, Clock, Copy, Hourglass, Landmark, Search, Send, ShieldCheck, Zap } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Alert, Card, Field, Modal, PageHeader, StatusBadge, useToast } from "../components/ui";
import { calcFees } from "../utils/fees";
import { payoutChecks } from "../utils/payoutRules";
import { fmtDateTime, inr, maskAccount } from "../utils/format";

const STEP_LABEL = { CREATED: "Payout created", PROCESSING: "Sent to bank", SUCCESS: "Credited to beneficiary", FAILED: "Failed – amount refunded" };

function Tracker({ txn }) {
  const steps = txn.status === "FAILED" ? ["CREATED", "PROCESSING", "FAILED"] : ["CREATED", "PROCESSING", "SUCCESS"];
  return (
    <ol className="tracker">
      {steps.map((s) => {
        const h = txn.history.find((x) => x.status === s);
        const state = h ? (s === "FAILED" ? "fail" : "done") : "todo";
        return (
          <li key={s} className={`tracker__step tracker__step--${state}`}>
            <span className="tracker__dot">{state === "done" ? <CircleCheck size={16} /> : state === "fail" ? <CircleX size={16} /> : <Hourglass size={14} />}</span>
            <span>
              <strong>{STEP_LABEL[s]}</strong>
              <small>{h ? fmtDateTime(h.at) : "Waiting…"}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function Payout() {
  const { db, user, balance, createPayout } = useStore();
  const toast = useToast();
  const [params] = useSearchParams();
  const [benId, setBenId] = useState(params.get("ben") || "");
  const [query, setQuery] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("IMPS");
  const [remarks, setRemarks] = useState("");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [txnId, setTxnId] = useState(null);

  const ben = db.beneficiaries.find((b) => b.id === benId);
  const fees = calcFees(db.settings, amount, mode);
  const checks = payoutChecks({ db, user, beneficiary: ben, amount, mode, balance });
  const allOk = checks.every((c) => c.ok);
  const txn = txnId ? db.transactions.find((t) => t.id === txnId) : null;
  const filtered = useMemo(() => db.beneficiaries.filter((b) => !query || `${b.name} ${b.accountNumber} ${b.bankName}`.toLowerCase().includes(query.toLowerCase())).slice(0, 8), [db.beneficiaries, query]);
  const impsMax = db.settings.modeLimits.IMPS;

  useEffect(() => {
    if (Number(amount) > impsMax && mode === "IMPS") setMode("NEFT");
  }, [amount, mode, impsMax]);

  const submit = () => {
    const r = createPayout({ beneficiaryId: benId, amount: Number(amount), mode, remarks, simulateFailure });
    setConfirming(false);
    if (!r.ok) return toast(r.error, "error");
    setTxnId(r.id);
  };
  const reset = () => {
    setTxnId(null);
    setAmount("");
    setRemarks("");
    setSimulateFailure(false);
  };

  if (txn) {
    return (
      <>
        <PageHeader title="Payout status" subtitle={txn.id} />
        <div className="grid grid--2-1">
          <Card title={txn.status === "SUCCESS" ? "Payout successful" : txn.status === "FAILED" ? "Payout failed" : "Payout in progress"} actions={<StatusBadge status={txn.status} />}>
            <div className="payout-result">
              <div className={`payout-result__amount payout-result__amount--${txn.status.toLowerCase()}`}>{inr(txn.amount)}</div>
              <p>
                to <b>{txn.beneficiary.name}</b> · {txn.beneficiary.bankName} {maskAccount(txn.beneficiary.accountNumber)} via {txn.mode}
              </p>
              <Tracker txn={txn} />
              {txn.status === "SUCCESS" && (
                <div className="utr">
                  <span>UTR / bank reference</span>
                  <strong className="mono">{txn.utr}</strong>
                  <button className="icon-btn" onClick={() => navigator.clipboard?.writeText(txn.utr).then(() => toast("UTR copied"))} aria-label="Copy UTR">
                    <Copy size={14} />
                  </button>
                </div>
              )}
              {txn.status === "FAILED" && (
                <Alert tone="error" title={`Bank response: ${txn.bankResponse.code}`}>
                  {txn.bankResponse.message}. {inr(txn.total)} (amount + bank fee) has been refunded to the wallet.
                </Alert>
              )}
              {(txn.status === "PROCESSING" || txn.status === "CREATED") && <p className="muted">Waiting for the bank’s confirmation (webhook callback). This page updates automatically.</p>}
            </div>
            <div className="row-actions">
              <button className="btn btn--primary" onClick={reset}>
                <Send size={16} /> New payout
              </button>
              <Link className="btn btn--ghost" to={`/transactions?id=${txn.id}`}>
                View in transactions
              </Link>
            </div>
          </Card>
          <Card title="Wallet deduction">
            <dl className="kv">
              <div><dt>Payout amount</dt><dd>{inr(txn.amount)}</dd></div>
              <div><dt>Bank fee ({txn.mode})</dt><dd>{inr(txn.bankFee)}</dd></div>
              <div className="kv__total"><dt>Total {txn.status === "FAILED" ? "(refunded)" : "deducted"}</dt><dd>{inr(txn.total)}</dd></div>
              <div><dt>Wallet balance now</dt><dd>{inr(balance)}</dd></div>
            </dl>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="New payout" subtitle="Send money to a registered beneficiary via IMPS or NEFT" />
      <div className="grid grid--2-1 align-start">
        <Card title="1. Beneficiary">
          {ben ? (
            <div className="ben-selected">
              <div>
                <strong>{ben.name}</strong>
                <span>
                  {ben.bankName} · {maskAccount(ben.accountNumber)} · {ben.ifsc}
                </span>
              </div>
              <StatusBadge status={ben.status} />
              <button className="btn btn--ghost btn--sm" onClick={() => setBenId("")}>
                Change
              </button>
            </div>
          ) : (
            <>
              <span className="input-icon">
                <Search size={16} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, account number or bank" autoFocus />
              </span>
              <ul className="ben-list">
                {filtered.map((b) => (
                  <li key={b.id}>
                    <button onClick={() => setBenId(b.id)}>
                      <span>
                        <strong>{b.name}</strong>
                        <small>
                          {b.bankName} · {maskAccount(b.accountNumber)}
                        </small>
                      </span>
                      <StatusBadge status={b.status} />
                    </button>
                  </li>
                ))}
                {!filtered.length && (
                  <li className="muted">
                    No beneficiaries match. <Link to="/beneficiaries?add=1">Add a beneficiary</Link>
                  </li>
                )}
              </ul>
            </>
          )}

          <h3 className="section-title">2. Amount & mode</h3>
          <div className="form-grid">
            <Field label="Amount (₹)" required>
              <span className="input-prefix">
                <span>₹</span>
                <input type="number" min="1" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </span>
            </Field>
            <Field label="Remarks" hint="Shown in reports and the bank narration">
              <input value={remarks} maxLength={40} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Trip advance – DL01 4521" />
            </Field>
          </div>
          <div className="mode-picker">
            {[
              { m: "IMPS", icon: Zap, t: "Instant, 24×7", d: `Up to ${inr(impsMax, false)} · bank fee ${inr(db.settings.bankFees.IMPS)}` },
              { m: "NEFT", icon: Clock, t: "Half-hourly batches", d: `No upper limit · bank fee ${inr(db.settings.bankFees.NEFT)}` },
            ].map((o) => (
              <button key={o.m} type="button" className={`mode${mode === o.m ? " active" : ""}`} onClick={() => setMode(o.m)} disabled={o.m === "IMPS" && Number(amount) > impsMax}>
                <o.icon size={20} />
                <span>
                  <strong>{o.m}</strong>
                  <small>{o.t}</small>
                  <small>{o.d}</small>
                </span>
              </button>
            ))}
          </div>
          <label className="check demo-only">
            <input type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} />
            <span>
              <b>Demo:</b> simulate a bank failure (to see the automatic refund)
            </span>
          </label>
        </Card>

        <div className="stack">
          <Card title="Wallet deduction">
            <dl className="kv">
              <div><dt>Payout amount</dt><dd>{inr(fees.amount)}</dd></div>
              <div><dt>Bank fee ({mode})</dt><dd>{inr(fees.bankFee)}</dd></div>
              <div className="kv__total"><dt>Total deduction</dt><dd>{inr(fees.total)}</dd></div>
              <div><dt>Wallet balance</dt><dd>{inr(balance)}</dd></div>
              <div><dt>Balance after payout</dt><dd className={balance - fees.total < 0 ? "neg" : ""}>{inr(balance - fees.total)}</dd></div>
            </dl>
          </Card>
          <Card title="Pre-payout checks" subtitle="Run again on the server before calling the bank">
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.key} className={c.ok ? "ok" : "bad"}>
                  {c.ok ? <CircleCheck size={16} /> : <CircleX size={16} />}
                  <span>
                    <strong>{c.label}</strong>
                    <small>{c.detail}</small>
                  </span>
                </li>
              ))}
            </ul>
            <button className="btn btn--primary btn--block" disabled={!allOk} onClick={() => setConfirming(true)}>
              <Send size={16} /> Review & send {fees.amount > 0 ? inr(fees.amount) : ""}
            </button>
          </Card>
        </div>
      </div>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Confirm payout"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirming(false)}>
              <ArrowLeft size={16} /> Edit
            </button>
            <button className="btn btn--primary" onClick={submit}>
              <ShieldCheck size={16} /> Confirm & send
            </button>
          </>
        }
      >
        {ben && (
          <div className="confirm">
            <div className="confirm__amount">{inr(fees.amount)}</div>
            <p>
              <Landmark size={14} /> {ben.name} · {ben.bankName} · A/c {ben.accountNumber} · {ben.ifsc}
            </p>
            <dl className="kv">
              <div><dt>Mode</dt><dd>{mode}</dd></div>
              <div><dt>Bank fee</dt><dd>{inr(fees.bankFee)}</dd></div>
              <div className="kv__total"><dt>Debited from wallet</dt><dd>{inr(fees.total)}</dd></div>
              {remarks && <div><dt>Remarks</dt><dd>{remarks}</dd></div>}
            </dl>
            <Alert tone="info">Payouts cannot be cancelled once sent. In production this step can require an OTP or a second approver (maker–checker).</Alert>
          </div>
        )}
      </Modal>
    </>
  );
}
