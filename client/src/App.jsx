import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { StoreProvider, useStore } from "./store/StoreContext";
import { ToastProvider } from "./components/ui";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Companies from "./pages/admin/Companies";
import CompanyDetail from "./pages/admin/CompanyDetail";
import Deposits from "./pages/admin/Deposits";
import AdminSettings from "./pages/admin/AdminSettings";
import TenantDashboard from "./pages/tenant/TenantDashboard";
import Payout from "./pages/tenant/Payout";
import Beneficiaries from "./pages/tenant/Beneficiaries";
import WalletPage from "./pages/tenant/WalletPage";
import UsersPage from "./pages/tenant/UsersPage";
import Transactions from "./pages/Transactions";
import Billing from "./pages/Billing";
import Summary from "./pages/Summary";
import AuditLog from "./pages/AuditLog";

const home = (user) => (user.role === "super_admin" ? "/admin" : "/app");

// Every visit to "New payout" (e.g. from the menu while a result is shown) starts a fresh form.
function PayoutRoute() {
  const location = useLocation();
  return <Payout key={location.key} />;
}

function RequireRole({ roles, children }) {
  const { user } = useStore();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={home(user)} replace />;
  return children;
}

function AppRoutes() {
  const { user } = useStore();
  const tenantRoles = ["company_admin", "company_user"];
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home(user)} replace /> : <Login />} />
      <Route
        path="/admin"
        element={
          <RequireRole roles={["super_admin"]}>
            <Layout />
          </RequireRole>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="companies" element={<Companies />} />
        <Route path="companies/:id" element={<CompanyDetail />} />
        <Route path="deposits" element={<Deposits />} />
        <Route path="transactions" element={<Transactions scope="admin" />} />
        <Route path="billing" element={<Billing scope="admin" />} />
        <Route path="audit" element={<AuditLog scope="admin" />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>
      <Route
        path="/app"
        element={
          <RequireRole roles={tenantRoles}>
            <Layout />
          </RequireRole>
        }
      >
        <Route index element={<TenantDashboard />} />
        <Route path="payout" element={<PayoutRoute />} />
        <Route path="beneficiaries" element={<Beneficiaries />} />
        <Route path="transactions" element={<Transactions scope="tenant" />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="summary" element={<Summary />} />
        <Route path="billing" element={<RequireRole roles={["company_admin"]}><Billing scope="tenant" /></RequireRole>} />
        <Route path="users" element={<RequireRole roles={["company_admin"]}><UsersPage /></RequireRole>} />
        <Route path="audit" element={<RequireRole roles={["company_admin"]}><AuditLog scope="tenant" /></RequireRole>} />
      </Route>
      <Route path="*" element={<Navigate to={user ? home(user) : "/login"} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <StoreProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </StoreProvider>
    </HashRouter>
  );
}
