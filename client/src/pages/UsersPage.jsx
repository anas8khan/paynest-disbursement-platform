import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { Alert, Badge, Card, DataTable, Field, Modal, PageHeader, StatusBadge, useToast } from "../components/ui";
import { ROLE_LABEL } from "../components/Layout";
import { fmtDateTime, inr } from "../utils/format";

const EMPTY = { name: "", email: "", title: "", role: "user", perTxnLimit: 50000, dailyLimit: 500000, payout: true, beneficiary: true, mfa: false };

export default function UsersPage() {
  const { db, user, createUser, updateUser } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null | "new" | user
  const [f, setF] = useState(EMPTY);
  const { limits } = db.settings;

  const openNew = () => {
    setF(EMPTY);
    setEditing("new");
  };
  const openEdit = (u) => {
    setF({ name: u.name, email: u.email, title: u.title || "", role: u.role, perTxnLimit: u.perTxnLimit, dailyLimit: u.dailyLimit, payout: u.permissions.payout, beneficiary: u.permissions.beneficiary, mfa: u.mfa });
    setEditing(u);
  };
  const emailTaken = editing === "new" && db.users.some((u) => u.email.toLowerCase() === f.email.trim().toLowerCase());
  const errors = {
    email: f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? "Enter a valid email" : emailTaken ? "A user with this email already exists" : "",
    perTxnLimit: Number(f.perTxnLimit) > limits.perTxn ? `Cannot exceed the company limit of ${inr(limits.perTxn, false)}` : "",
    dailyLimit: Number(f.dailyLimit) > limits.daily ? `Cannot exceed the company limit of ${inr(limits.daily, false)}` : Number(f.dailyLimit) < Number(f.perTxnLimit) ? "Daily limit must be at least the per-payout limit" : "",
  };
  const valid = f.name.trim().length >= 3 && f.email && !Object.values(errors).some(Boolean) && Number(f.perTxnLimit) > 0;
  // An admin must keep admin rights and 2FA on their own account.
  const self = editing && editing !== "new" && editing.id === user.id;

  const save = () => {
    const data = { name: f.name.trim(), email: f.email.trim().toLowerCase(), title: f.title.trim(), role: f.role, perTxnLimit: Number(f.perTxnLimit), dailyLimit: Number(f.dailyLimit), mfa: f.role === "admin" ? true : f.mfa, permissions: { payout: f.payout, beneficiary: f.beneficiary } };
    if (editing === "new") {
      createUser(data);
      toast(`${data.name} created – invitation email sent`);
    } else {
      updateUser(editing.id, data, `${data.name}: ${ROLE_LABEL[data.role]}, ${inr(data.perTxnLimit, false)} / payout, ${inr(data.dailyLimit, false)} / day`);
      toast(`${data.name} updated`);
    }
    setEditing(null);
  };
  const toggle = (u) => {
    const next = u.status === "active" ? "inactive" : "active";
    updateUser(u.id, { status: next }, `${u.name} ${next === "active" ? "reactivated" : "deactivated"}`);
    toast(`${u.name} ${next === "active" ? "reactivated" : "deactivated"}`);
  };

  return (
    <>
      <PageHeader title="Users & limits" subtitle={`Company limits: ${inr(limits.perTxn, false)} per payout · ${inr(limits.daily, false)} per day (change in Bank & settings)`} actions={<button className="btn btn--primary" onClick={openNew}><UserPlus size={16} /> Add user</button>} />
      <Card pad={false}>
        <DataTable
          rows={db.users}
          columns={[
            { key: "name", label: "User", render: (u) => <span><strong>{u.name}</strong><small className="block muted">{u.email}{u.title ? ` · ${u.title}` : ""}</small></span> },
            { key: "role", label: "Role", render: (u) => <Badge tone={u.role === "admin" ? "violet" : "gray"}>{ROLE_LABEL[u.role]}</Badge> },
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
                    <button className="btn btn--ghost btn--sm" onClick={() => toggle(u)}>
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
          <Field label="Job title">
            <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Fleet Coordinator" />
          </Field>
          <Field label="Role" hint={f.role === "admin" ? "Admins manage users, funds, settings and reports; 2FA is mandatory" : "Users send payouts within their limits"}>
            <select value={f.role} disabled={self} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </Field>
          <Field label="Per-payout limit (₹)" required error={errors.perTxnLimit}>
            <input type="number" min="1" value={f.perTxnLimit} onChange={(e) => setF({ ...f, perTxnLimit: e.target.value })} />
          </Field>
          <Field label="Daily limit (₹)" required error={errors.dailyLimit}>
            <input type="number" min="1" value={f.dailyLimit} onChange={(e) => setF({ ...f, dailyLimit: e.target.value })} />
          </Field>
        </div>
        <div className="checks-inline">
          <label className="check"><input type="checkbox" checked={f.payout} onChange={(e) => setF({ ...f, payout: e.target.checked })} /> Can initiate payouts</label>
          <label className="check"><input type="checkbox" checked={f.role === "admin" || f.beneficiary} disabled={f.role === "admin"} onChange={(e) => setF({ ...f, beneficiary: e.target.checked })} /> Can add / remove beneficiaries</label>
          <label className="check"><input type="checkbox" checked={f.role === "admin" || f.mfa} disabled={f.role === "admin"} onChange={(e) => setF({ ...f, mfa: e.target.checked })} /> Require two-factor authentication</label>
        </div>
        {editing === "new" && <Alert tone="info">The user receives an email invitation to set their own password. Passwords are stored only as hashes.</Alert>}
      </Modal>
    </>
  );
}
