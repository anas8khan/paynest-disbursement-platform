import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { useStore } from "../../store/StoreContext";
import { Alert, Badge, Card, DataTable, Field, Modal, PageHeader, StatusBadge, useToast } from "../../components/ui";
import { ROLE_LABEL } from "../../components/Layout";
import { fmtDateTime, inr } from "../../utils/format";

const EMPTY = { name: "", email: "", role: "company_user", perTxnLimit: 50000, dailyLimit: 500000, payout: true, beneficiary: true, mfa: false };

export default function UsersPage() {
  const { db, user, company, createUser, updateUser } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null | "new" | user
  const [f, setF] = useState(EMPTY);
  const users = db.users.filter((u) => u.companyId === company.id && u.role !== "super_admin");

  const openNew = () => {
    setF(EMPTY);
    setEditing("new");
  };
  const openEdit = (u) => {
    setF({ name: u.name, email: u.email, role: u.role, perTxnLimit: u.perTxnLimit, dailyLimit: u.dailyLimit, payout: u.permissions.payout, beneficiary: u.permissions.beneficiary, mfa: u.mfa });
    setEditing(u);
  };
  const emailTaken = editing === "new" && db.users.some((u) => u.email.toLowerCase() === f.email.trim().toLowerCase());
  const errors = {
    email: f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? "Enter a valid email" : emailTaken ? "A user with this email already exists" : "",
    perTxnLimit: Number(f.perTxnLimit) > company.limits.perTxn ? `Cannot exceed company limit of ${inr(company.limits.perTxn, false)}` : "",
    dailyLimit: Number(f.dailyLimit) > company.limits.daily ? `Cannot exceed company limit of ${inr(company.limits.daily, false)}` : Number(f.dailyLimit) < Number(f.perTxnLimit) ? "Daily limit must be at least the per-transaction limit" : "",
  };
  const valid = f.name.trim().length >= 3 && f.email && !Object.values(errors).some(Boolean) && Number(f.perTxnLimit) > 0;

  const save = () => {
    const data = { name: f.name.trim(), email: f.email.trim().toLowerCase(), role: f.role, perTxnLimit: Number(f.perTxnLimit), dailyLimit: Number(f.dailyLimit), mfa: f.mfa, permissions: { payout: f.payout, beneficiary: f.beneficiary } };
    if (editing === "new") {
      createUser({ ...data, companyId: company.id });
      toast(`${data.name} created – invitation email sent`);
    } else {
      updateUser(editing.id, data, `${data.name}: limits ${inr(data.perTxnLimit, false)} / txn, ${inr(data.dailyLimit, false)} / day`);
      toast(`${data.name} updated`);
    }
    setEditing(null);
  };

  return (
    <>
      <PageHeader title="Users & limits" subtitle={`Company limits: ${inr(company.limits.perTxn, false)} per payout · ${inr(company.limits.daily, false)} per day (set by PayNest)`} actions={<button className="btn btn--primary" onClick={openNew}><UserPlus size={16} /> Add user</button>} />
      <Card pad={false}>
        <DataTable
          rows={users}
          columns={[
            { key: "name", label: "User", render: (u) => <span><strong>{u.name}</strong><small className="block muted">{u.email}</small></span> },
            { key: "role", label: "Role", render: (u) => <Badge tone={u.role === "company_admin" ? "violet" : "gray"}>{ROLE_LABEL[u.role]}</Badge> },
            { key: "per", label: "Per payout", align: "right", render: (u) => inr(u.perTxnLimit, false) },
            { key: "daily", label: "Daily limit", align: "right", render: (u) => inr(u.dailyLimit, false) },
            { key: "perm", label: "Permissions", render: (u) => <span className="perm">{u.permissions.payout && <Badge tone="indigo">Payouts</Badge>}{u.permissions.beneficiary && <Badge tone="cyan">Beneficiaries</Badge>}{u.mfa && <Badge tone="green">2FA</Badge>}</span> },
            { key: "last", label: "Last login", render: (u) => (u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : <span className="muted">Invited</span>) },
            { key: "status", label: "Status", render: (u) => <StatusBadge status={u.status} /> },
            {
              key: "act",
              label: "",
              render: (u) => (
                <div className="row-actions">
                  <button className="btn btn--ghost btn--sm" onClick={() => openEdit(u)}>
                    <Pencil size={14} /> Edit
                  </button>
                  {u.id !== user.id && (
                    <button className="btn btn--ghost btn--sm" onClick={() => { updateUser(u.id, { status: u.status === "active" ? "inactive" : "active" }, `${u.name} ${u.status === "active" ? "deactivated" : "reactivated"}`); toast(`${u.name} ${u.status === "active" ? "deactivated" : "reactivated"}`); }}>
                      {u.status === "active" ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add user" : `Edit ${editing?.name}`}
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn--primary" disabled={!valid} onClick={save}>{editing === "new" ? "Create & send invite" : "Save changes"}</button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="Full name" required>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Work email" required error={errors.email}>
            <input type="email" value={f.email} disabled={editing !== "new"} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Role">
            <select value={f.role} disabled={editing !== "new" && editing?.id === user.id} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="company_user">Company User</option>
              <option value="company_admin">Company Admin</option>
            </select>
          </Field>
          <div />
          <Field label="Per-payout limit (₹)" required error={errors.perTxnLimit}>
            <input type="number" min="1" value={f.perTxnLimit} onChange={(e) => setF({ ...f, perTxnLimit: e.target.value })} />
          </Field>
          <Field label="Daily limit (₹)" required error={errors.dailyLimit}>
            <input type="number" min="1" value={f.dailyLimit} onChange={(e) => setF({ ...f, dailyLimit: e.target.value })} />
          </Field>
        </div>
        <div className="checks-inline">
          <label className="check"><input type="checkbox" checked={f.payout} onChange={(e) => setF({ ...f, payout: e.target.checked })} /> Can initiate payouts</label>
          <label className="check"><input type="checkbox" checked={f.beneficiary} onChange={(e) => setF({ ...f, beneficiary: e.target.checked })} /> Can add / remove beneficiaries</label>
          <label className="check"><input type="checkbox" checked={f.mfa} onChange={(e) => setF({ ...f, mfa: e.target.checked })} /> Require two-factor authentication</label>
        </div>
        {editing === "new" && <Alert tone="info">The user receives an email invitation to set their own password. Passwords are stored only as bcrypt hashes.</Alert>}
      </Modal>
    </>
  );
}
