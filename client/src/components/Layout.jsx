import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeftRight, Bell, ChartPie, Landmark, LayoutDashboard, LogOut, Menu, RefreshCw, ScrollText, Send, Settings, UserCog, Users, Wallet, X } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { initials, inr } from "../utils/format";
import { Logo } from "./ui";

export const ROLE_LABEL = { admin: "Admin", user: "User" };

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/payout", label: "New payout", icon: Send },
  { to: "/beneficiaries", label: "Beneficiaries", icon: Users },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/summary", label: "Business summary", icon: ChartPie },
  { to: "/bank-charges", label: "Bank charges", icon: Landmark, admin: true },
  { to: "/users", label: "Users & limits", icon: UserCog, admin: true },
  { to: "/audit", label: "Audit log", icon: ScrollText, admin: true },
  { to: "/settings", label: "Bank & settings", icon: Settings, admin: true },
];

export default function Layout() {
  const { user, company, db, balance, isAdmin, logout, resetDemo } = useStore();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location.pathname]);

  const nav = NAV.filter((n) => !n.admin || isAdmin);
  const pending = db.transactions.filter((t) => t.status === "PROCESSING" || t.status === "CREATED").length;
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
          <span className="sidebar__tenant-label">Company</span>
          <strong>{company.name}</strong>
          <span className="sidebar__wallet">
            <Wallet size={14} /> {inr(balance)}
          </span>
        </div>
        <nav className="sidebar__nav" aria-label="Main">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <item.icon size={18} />
              <span>{item.label}</span>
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
            <button className="icon-btn topbar__bell" title={`${pending} payouts awaiting bank confirmation`} onClick={() => navigate("/transactions")} aria-label="Notifications">
              <Bell size={18} />
              {pending > 0 && <em>{pending}</em>}
            </button>
            <div className="user-chip">
              <span className="avatar">{initials(user.name)}</span>
              <span className="user-chip__text">
                <strong>{user.name}</strong>
                <small>
                  {ROLE_LABEL[user.role]} · {user.title}
                </small>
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
