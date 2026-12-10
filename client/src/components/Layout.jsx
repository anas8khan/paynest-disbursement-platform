import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeftRight, Bell, Building2, ChartPie, FileText, HandCoins, LayoutDashboard, LogOut, Menu, Receipt, RefreshCw, ScrollText, Send, Settings, UserCog, Users, Wallet, X } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { initials, inr } from "../utils/format";
import { Logo } from "./ui";

export const ROLE_LABEL = { super_admin: "Super Admin", company_admin: "Company Admin", company_user: "Company User" };

const ADMIN_NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/companies", label: "Companies", icon: Building2 },
  { to: "/admin/deposits", label: "Wallet credits", icon: HandCoins, badge: "deposits" },
  { to: "/admin/transactions", label: "All transactions", icon: ArrowLeftRight },
  { to: "/admin/billing", label: "Billing & fees", icon: Receipt },
  { to: "/admin/audit", label: "Audit logs", icon: ScrollText },
  { to: "/admin/settings", label: "Bank & settings", icon: Settings },
];

const tenantNav = (role) => [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/payout", label: "New payout", icon: Send },
  { to: "/app/beneficiaries", label: "Beneficiaries", icon: Users },
  { to: "/app/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/app/wallet", label: "Wallet", icon: Wallet },
  { to: "/app/summary", label: "Business summary", icon: ChartPie },
  ...(role === "company_admin"
    ? [
        { to: "/app/billing", label: "Fee reports", icon: FileText },
        { to: "/app/users", label: "Users & limits", icon: UserCog },
        { to: "/app/audit", label: "Activity log", icon: ScrollText },
      ]
    : []),
];

export default function Layout() {
  const { user, company, db, balances, logout, resetDemo } = useStore();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location.pathname]);

  const isAdmin = user.role === "super_admin";
  const nav = isAdmin ? ADMIN_NAV : tenantNav(user.role);
  const pendingDeposits = db.deposits.filter((d) => d.status === "pending").length;
  const processing = db.transactions.filter((t) => (t.status === "PROCESSING" || t.status === "CREATED") && (isAdmin || t.companyId === user.companyId)).length;

  const doLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`shell${open ? " shell--open" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar__brand">
          <Logo light />
          <button className="icon-btn sidebar__close" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <div className="sidebar__tenant">
          <span className="sidebar__tenant-label">{isAdmin ? "Platform owner" : "Company"}</span>
          <strong>{company.name}</strong>
          {!isAdmin && (
            <span className="sidebar__wallet">
              <Wallet size={14} /> {inr(balances[company.id] || 0)}
            </span>
          )}
        </div>
        <nav className="sidebar__nav" aria-label="Main">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <item.icon size={18} />
              <span>{item.label}</span>
              {item.badge === "deposits" && pendingDeposits > 0 && <em className="nav-badge">{pendingDeposits}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__foot">
          <button className="sidebar__link" onClick={() => window.confirm("Reset all demo data to the original sample data?") && resetDemo()}>
            <RefreshCw size={16} /> Reset demo data
          </button>
          <button className="sidebar__link" onClick={doLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="sidebar-scrim" onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn topbar__menu" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar__env">
            <span className="dot" /> Prototype · demo data · bank sandbox
          </div>
          <div className="topbar__right">
            <button className="icon-btn topbar__bell" title={`${processing} payouts processing${isAdmin ? ` · ${pendingDeposits} deposits awaiting verification` : ""}`} onClick={() => navigate(isAdmin && pendingDeposits ? "/admin/deposits" : isAdmin ? "/admin/transactions" : "/app/transactions")} aria-label="Notifications">
              <Bell size={18} />
              {processing + (isAdmin ? pendingDeposits : 0) > 0 && <em>{processing + (isAdmin ? pendingDeposits : 0)}</em>}
            </button>
            <div className="user-chip">
              <span className="avatar">{initials(user.name)}</span>
              <span className="user-chip__text">
                <strong>{user.name}</strong>
                <small>{ROLE_LABEL[user.role]}</small>
              </span>
            </div>
            <button className="btn btn--ghost btn--sm topbar__logout" onClick={doLogout}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
