import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CircleCheck, CircleX, Download, Loader2, Plus, Search, Send, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, DataTable, Field, Modal, PageHeader, StatusBadge, Card, useToast } from "../../components/ui";
import { ACCOUNT_RE, lookupIfsc } from "../../utils/ifsc";
import { fmtDate, maskAccount } from "../../utils/format";

const SAMPLE_CSV = `name,account_number,ifsc,bank_name
Ravi Kumar,123456789012,SBIN0001234,State Bank of India
Asha Devi,50100234567891,HDFC0000456,HDFC Bank
Prem Transport,918020045678,UTIB0000789,Axis Bank
Invalid Row,12345,ABCD1234567,Unknown Bank
Sunil Yadav,33021987654,PUNB0123400,Punjab National Bank
`;

function parseCsv(text) {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (!lines.length) return { error: "The file is empty." };
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const need = ["name", "account_number", "ifsc", "bank_name"];
  const missing = need.filter((h) => !header.includes(h));
  if (missing.length) return { error: `Missing column(s): ${missing.join(", ")}. Expected: ${need.join(", ")}` };
  return {
    rows: lines.slice(1).map((line, i) => {
      const cells = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const get = (k) => cells[header.indexOf(k)] || "";
      return { line: i + 2, name: get("name"), accountNumber: get("account_number").replace(/\s/g, ""), ifsc: get("ifsc").toUpperCase(), bankName: get("bank_name") };
    }),
  };
}

function validateRow(row, existing) {
  const errors = [];
  if (row.name.length < 3) errors.push("Name too short");
  if (!ACCOUNT_RE.test(row.accountNumber)) errors.push("Account number must be 9–18 digits");
  const ifsc = lookupIfsc(row.ifsc);
  if (!ifsc.valid) errors.push("Invalid IFSC");
  if (existing.some((b) => b.accountNumber === row.accountNumber && b.ifsc === row.ifsc)) errors.push("Already registered");
  return { ...row, errors, bankResolved: ifsc.valid ? ifsc.bank : row.bankName, branch: ifsc.branch };
}

function AddBeneficiary({ open, onClose, existing }) {
  const { addBeneficiaries } = useStore();
  const toast = useToast();
  const [f, setF] = useState({ name: "", accountNumber: "", confirm: "", ifsc: "" });
  const [verify, setVerify] = useState(null); // null | "loading" | {ok, name}
  const set = (k) => (e) => {
    setF({ ...f, [k]: k === "ifsc" ? e.target.value.toUpperCase() : e.target.value });
    setVerify(null);
  };
  const ifsc = f.ifsc.length >= 11 ? lookupIfsc(f.ifsc) : null;
  const errors = {
    name: f.name && f.name.trim().length < 3 ? "Enter the full name as per bank records" : "",
    accountNumber: f.accountNumber && !ACCOUNT_RE.test(f.accountNumber) ? "9–18 digits" : existing.some((b) => b.accountNumber === f.accountNumber && b.ifsc === f.ifsc) ? "This account is already registered" : "",
    confirm: f.confirm && f.confirm !== f.accountNumber ? "Account numbers do not match" : "",
    ifsc: ifsc && !ifsc.valid ? ifsc.error : "",
  };
  const valid = f.name.trim().length >= 3 && ACCOUNT_RE.test(f.accountNumber) && f.confirm === f.accountNumber && ifsc?.valid && !errors.accountNumber;

  const pennyDrop = () => {
    setVerify("loading");
    setTimeout(() => setVerify({ ok: !f.accountNumber.endsWith("000"), name: f.name.trim().toUpperCase() }), 1400);
  };
  const close = () => {
    setF({ name: "", accountNumber: "", confirm: "", ifsc: "" });
    setVerify(null);
    onClose();
  };
  const save = () => {
    const verified = verify && verify !== "loading" && verify.ok;
    addBeneficiaries([{ name: f.name.trim(), accountNumber: f.accountNumber, ifsc: ifsc.ifsc, bankName: ifsc.bank, branch: ifsc.branch, status: verified ? "verified" : "pending", verifiedName: verified ? verify.name : null }]);
    toast(`${f.name.trim()} added${verified ? " and verified" : " – verification pending"}`);
    close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add beneficiary"
      footer={
        <>
          <button className="btn btn--ghost" onClick={close}>Cancel</button>
          <button className="btn btn--primary" disabled={!valid} onClick={save}>
            <Plus size={16} /> Save beneficiary
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Beneficiary name" required error={errors.name}>
          <input value={f.name} onChange={set("name")} placeholder="As per bank records" autoFocus />
        </Field>
        <Field label="IFSC" required error={errors.ifsc} hint={ifsc?.valid ? `${ifsc.bank} · ${ifsc.branch}` : "e.g. HDFC0001234"}>
          <input value={f.ifsc} onChange={set("ifsc")} maxLength={11} placeholder="ABCD0123456" className="mono" />
        </Field>
        <Field label="Account number" required error={errors.accountNumber}>
          <input value={f.accountNumber} onChange={(e) => set("accountNumber")({ target: { value: e.target.value.replace(/\D/g, "") } })} inputMode="numeric" maxLength={18} className="mono" />
        </Field>
        <Field label="Confirm account number" required error={errors.confirm}>
          <input value={f.confirm} onChange={(e) => set("confirm")({ target: { value: e.target.value.replace(/\D/g, "") } })} inputMode="numeric" maxLength={18} className="mono" onPaste={(e) => e.preventDefault()} />
        </Field>
      </div>
      {ifsc?.valid && (
        <div className="ifsc-ok">
          <CircleCheck size={16} /> IFSC verified: <b>{ifsc.bank}</b>, {ifsc.branch}
        </div>
      )}
      <div className="verify-box">
        <div>
          <strong>Bank account verification (penny drop)</strong>
          <small>₹1 is sent to the account and the name registered with the bank is matched. Optional, but verified beneficiaries can be paid immediately.</small>
        </div>
        {verify === "loading" ? (
          <span className="muted">
            <Loader2 size={16} className="spin" /> Verifying…
          </span>
        ) : verify ? (
          verify.ok ? (
            <span className="ok">
              <CircleCheck size={16} /> Name at bank: {verify.name}
            </span>
          ) : (
            <span className="bad">
              <CircleX size={16} /> Account not found
            </span>
          )
        ) : (
          <button className="btn btn--ghost btn--sm" disabled={!valid} onClick={pennyDrop}>
            <ShieldCheck size={14} /> Verify account
          </button>
        )}
      </div>
    </Modal>
  );
}

function BulkUpload({ open, onClose, existing }) {
  const { addBeneficiaries } = useStore();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const input = useRef();

  const load = (text, name) => {
    const r = parseCsv(text);
    setFileName(name);
    if (r.error) {
      setError(r.error);
      setRows(null);
      return;
    }
    setError("");
    const seen = [...existing];
    setRows(
      r.rows.map((row) => {
        const v = validateRow(row, seen);
        if (!v.errors.length) seen.push({ accountNumber: row.accountNumber, ifsc: row.ifsc });
        return v;
      })
    );
  };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((t) => load(t, file.name));
    e.target.value = "";
  };
  const sample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "beneficiaries-template.csv" });
    a.click();
  };
  const good = rows?.filter((r) => !r.errors.length) || [];
  const close = () => {
    setRows(null);
    setError("");
    setFileName("");
    onClose();
  };
  const importRows = () => {
    addBeneficiaries(good.map((r) => ({ name: r.name, accountNumber: r.accountNumber, ifsc: r.ifsc, bankName: r.bankResolved, branch: r.branch, status: "verified", verifiedName: r.name.toUpperCase() })), "bulk");
    toast(`${good.length} beneficiaries imported${rows.length - good.length ? ` · ${rows.length - good.length} rows skipped` : ""}`);
    close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Bulk upload beneficiaries"
      width={760}
      footer={
        <>
          <button className="btn btn--ghost" onClick={close}>Cancel</button>
          <button className="btn btn--primary" disabled={!good.length} onClick={importRows}>
            <Upload size={16} /> Import {good.length || ""} valid rows
          </button>
        </>
      }
    >
      <p className="muted">
        CSV columns: <code>name, account_number, ifsc, bank_name</code>. Every row is validated (IFSC, account format, duplicates) before anything is saved.
      </p>
      <div className="upload-row">
        <button className="btn btn--ghost" onClick={() => input.current.click()}>
          <Upload size={16} /> Choose CSV file
        </button>
        <button className="btn btn--ghost" onClick={() => load(SAMPLE_CSV, "sample.csv")}>
          Use sample data
        </button>
        <button className="link-btn" onClick={sample}>
          <Download size={14} /> Download template
        </button>
        <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
        {fileName && <span className="muted">{fileName}</span>}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {rows && (
        <>
          <div className="upload-summary">
            <span className="ok">
              <CircleCheck size={14} /> {good.length} valid
            </span>
            <span className="bad">
              <CircleX size={14} /> {rows.length - good.length} with errors
            </span>
          </div>
          <div className="table-wrap table-wrap--scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Name</th>
                  <th>Account</th>
                  <th>IFSC</th>
                  <th>Bank</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className={r.errors.length ? "row-bad" : ""}>
                    <td>{r.line}</td>
                    <td>{r.name}</td>
                    <td className="mono">{r.accountNumber}</td>
                    <td className="mono">{r.ifsc}</td>
                    <td>{r.bankResolved}</td>
                    <td>{r.errors.length ? <span className="bad">{r.errors.join("; ")}</span> : <span className="ok">Ready</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
}

export default function Beneficiaries() {
  const { db, user, company, verifyBeneficiary, removeBeneficiary, userById } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const mine = useMemo(() => db.beneficiaries.filter((b) => b.companyId === company.id), [db.beneficiaries, company.id]);
  const rows = mine.filter((b) => (status === "all" || b.status === status) && (!q || `${b.name} ${b.accountNumber} ${b.ifsc} ${b.bankName}`.toLowerCase().includes(q.toLowerCase())));
  const canEdit = user.role === "company_admin" || user.permissions.beneficiary;
  const closeParam = (k) => {
    params.delete(k);
    setParams(params, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Beneficiaries"
        subtitle={`${mine.length} registered · ${mine.filter((b) => b.status === "verified").length} verified`}
        actions={
          canEdit && (
            <>
              <button className="btn btn--ghost" onClick={() => setParams({ bulk: "1" })}>
                <Upload size={16} /> Bulk upload
              </button>
              <button className="btn btn--primary" onClick={() => setParams({ add: "1" })}>
                <Plus size={16} /> Add beneficiary
              </button>
            </>
          )
        }
      />
      {!canEdit && <Alert tone="info">Your Company Admin has not given you permission to add beneficiaries. You can still send payouts to existing ones.</Alert>}
      <Card pad={false}>
        <div className="toolbar">
          <span className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, account, IFSC or bank" />
          </span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending verification</option>
          </select>
        </div>
        <DataTable
          rows={rows}
          columns={[
            { key: "name", label: "Beneficiary", render: (b) => <span><strong>{b.name}</strong>{b.verifiedName && <small className="block muted">Bank name: {b.verifiedName}</small>}</span> },
            { key: "acc", label: "Account", render: (b) => <span className="mono">{maskAccount(b.accountNumber)}</span> },
            { key: "ifsc", label: "IFSC", render: (b) => <span className="mono">{b.ifsc}</span> },
            { key: "bank", label: "Bank", render: (b) => <span>{b.bankName}<small className="block muted">{b.branch}</small></span> },
            { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
            { key: "added", label: "Added", render: (b) => <span>{fmtDate(b.createdAt)}<small className="block muted">by {userById(b.addedBy)?.name || "—"}</small></span> },
            {
              key: "actions",
              label: "",
              render: (b) => (
                <div className="row-actions">
                  {b.status === "verified" ? (
                    <Link className="btn btn--ghost btn--sm" to={`/app/payout?ben=${b.id}`}>
                      <Send size={14} /> Pay
                    </Link>
                  ) : (
                    canEdit && (
                      <button className="btn btn--ghost btn--sm" onClick={() => { verifyBeneficiary(b.id); toast(`${b.name} verified`); }}>
                        <ShieldCheck size={14} /> Verify
                      </button>
                    )
                  )}
                  {canEdit && (
                    <button className="icon-btn" aria-label={`Remove ${b.name}`} onClick={() => window.confirm(`Remove ${b.name}?`) && (removeBeneficiary(b.id), toast(`${b.name} removed`))}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
      <AddBeneficiary open={params.get("add") === "1" && canEdit} onClose={() => closeParam("add")} existing={mine} />
      <BulkUpload open={params.get("bulk") === "1" && canEdit} onClose={() => closeParam("bulk")} existing={mine} />
    </>
  );
}
