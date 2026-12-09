import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock, Download, FileSpreadsheet, FileText, Hourglass, Info, RotateCcw, X } from "lucide-react";
import { exportCSV, exportExcel, exportPDF } from "../utils/export";
import { addDays, dayKey } from "../utils/format";

export function Logo({ light = false }) {
  return (
    <span className={`logo${light ? " logo--light" : ""}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#4338ca" />
        <path d="M14 38c6 8 30 8 36 0" fill="none" stroke="#a5f3fc" strokeWidth="5" strokeLinecap="round" />
        <path d="M22 34V18h12a8 8 0 0 1 0 16H22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        Pay<b>Nest</b>
      </span>
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = "", pad = true }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card__head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className={pad ? "card__body" : ""}>{children}</div>
    </section>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = "indigo" }) {
  return (
    <div className={`stat stat--${tone}`}>
      <div className="stat__icon">{Icon && <Icon size={20} />}</div>
      <div className="stat__body">
        <span className="stat__label">{label}</span>
        <strong className="stat__value">{value}</strong>
        {sub && <span className="stat__sub">{sub}</span>}
      </div>
    </div>
  );
}

const STATUS = {
  CREATED: { tone: "gray", icon: Clock, label: "Created" },
  PROCESSING: { tone: "amber", icon: Hourglass, label: "Processing" },
  SUCCESS: { tone: "green", icon: CircleCheck, label: "Success" },
  FAILED: { tone: "red", icon: CircleX, label: "Failed" },
  REVERSED: { tone: "violet", icon: RotateCcw, label: "Reversed" },
  pending: { tone: "amber", label: "Pending" },
  credited: { tone: "green", label: "Credited" },
  rejected: { tone: "red", label: "Rejected" },
  verified: { tone: "green", label: "Verified" },
  active: { tone: "green", label: "Active" },
  inactive: { tone: "gray", label: "Inactive" },
  suspended: { tone: "red", label: "Suspended" },
};

export function StatusBadge({ status }) {
  const s = STATUS[status] || { tone: "gray", label: status };
  const Icon = s.icon;
  return (
    <span className={`badge badge--${s.tone}`}>
      {Icon && <Icon size={12} />}
      {s.label}
    </span>
  );
}

export const Badge = ({ tone = "gray", children }) => <span className={`badge badge--${tone}`}>{children}</span>;

function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
}

export function Modal({ open, onClose, title, children, footer, width = 560 }) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <header className="modal__head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({ open, onClose, title, children }) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay overlay--drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal__head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="drawer__body">{children}</div>
      </aside>
    </div>,
    document.body
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} className={value === t.value ? "active" : ""} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="tabs__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, children, required }) {
  return (
    <label className={`field${error ? " field--error" : ""}`}>
      <span className="field__label">
        {label}
        {required && <i>*</i>}
      </span>
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

export function Alert({ tone = "info", title, children, icon: Icon = Info }) {
  return (
    <div className={`alert alert--${tone}`}>
      <Icon size={18} />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export const EmptyState = ({ icon: Icon = Info, title, children }) => (
  <div className="empty">
    <Icon size={28} />
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
);

// Columns: { key, label, render?(row), get?(row) (also used for exports), align?, format? }
export function DataTable({ columns, rows, pageSize = 12, onRowClick, empty = "No records found", rowKey = (r) => r.id }) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [rows.length]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const slice = rows.slice(page * pageSize, page * pageSize + pageSize);
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.align === "right" ? "num" : ""}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slice.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="table__empty">
                {empty}
              </td>
            </tr>
          ) : (
            slice.map((r) => (
              <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={onRowClick ? "clickable" : ""}>
                {columns.map((c) => (
                  <td key={c.key} className={c.align === "right" ? "num" : ""}>
                    {c.render ? c.render(r) : c.get ? c.get(r) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {rows.length > pageSize && (
        <div className="pager">
          <span>
            {page * pageSize + 1}–{Math.min(rows.length, (page + 1) * pageSize)} of {rows.length}
          </span>
          <div>
            <button className="icon-btn" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <ChevronLeft size={16} />
            </button>
            <span className="pager__page">
              {page + 1} / {pages}
            </span>
            <button className="icon-btn" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExportMenu({ columns, rows, filename, title, subtitle }) {
  const toast = useToast();
  const cols = columns.filter((c) => c.get);
  const run = async (kind) => {
    if (kind === "csv") exportCSV(cols, rows, filename);
    if (kind === "xlsx") exportExcel(cols, rows, filename, title);
    if (kind === "pdf") await exportPDF(cols, rows, filename, title, subtitle);
    toast(`${title} exported as ${kind === "xlsx" ? "Excel" : kind.toUpperCase()} (${rows.length} rows)`);
  };
  return (
    <div className="btn-group" aria-label="Export">
      <button className="btn btn--ghost btn--sm" onClick={() => run("csv")} disabled={!rows.length}>
        <Download size={14} /> CSV
      </button>
      <button className="btn btn--ghost btn--sm" onClick={() => run("xlsx")} disabled={!rows.length}>
        <FileSpreadsheet size={14} /> Excel
      </button>
      <button className="btn btn--ghost btn--sm" onClick={() => run("pdf")} disabled={!rows.length}>
        <FileText size={14} /> PDF
      </button>
    </div>
  );
}

const RANGE_PRESETS = [
  { label: "Today", days: 0 },
  { label: "7 days", days: 6 },
  { label: "30 days", days: 29 },
];
export const presetRange = (days) => ({ from: dayKey(addDays(new Date(), -days)), to: dayKey(new Date()) });
export const inRange = (iso, range) => {
  const k = dayKey(iso);
  return (!range.from || k >= range.from) && (!range.to || k <= range.to);
};

export function DateRange({ value, onChange }) {
  const active = RANGE_PRESETS.find((p) => {
    const r = presetRange(p.days);
    return r.from === value.from && r.to === value.to;
  });
  return (
    <div className="daterange">
      <div className="seg">
        {RANGE_PRESETS.map((p) => (
          <button key={p.label} className={active === p ? "active" : ""} onClick={() => onChange(presetRange(p.days))}>
            {p.label}
          </button>
        ))}
      </div>
      <input type="date" value={value.from} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })} aria-label="From date" />
      <span>to</span>
      <input type="date" value={value.to} min={value.from} max={dayKey(new Date())} onChange={(e) => onChange({ ...value, to: e.target.value })} aria-label="To date" />
    </div>
  );
}

const ToastContext = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = "success") => {
    const id = Math.random();
    setItems((xs) => [...xs, { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`}>
            {t.tone === "error" ? <CircleX size={18} /> : <CircleCheck size={18} />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
