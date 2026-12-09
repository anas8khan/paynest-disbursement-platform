import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { StoreProvider, useStore } from "./store/StoreContext";
import { ToastProvider } from "./components/ui";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Payout from "./pages/Payout";
import Beneficiaries from "./pages/Beneficiaries";
import Transactions from "./pages/Transactions";
import WalletPage from "./pages/WalletPage";
import Summary from "./pages/Summary";
import BankCharges from "./pages/BankCharges";
import UsersPage from "./pages/UsersPage";
import AuditLog from "./pages/AuditLog";
import Settings from "./pages/Settings";

function RequireAuth({ adminOnly = false, children }) {
  const { user } = useStore();
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

// Every visit to "New payout" (e.g. from the menu while a result is shown) starts a fresh form.
function PayoutRoute() {
  const location = useLocation();
  return <Payout key={location.key} />;
}

function AppRoutes() {
  const { user } = useStore();
  const admin = (el) => <RequireAuth adminOnly>{el}</RequireAuth>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="payout" element={<PayoutRoute />} />
        <Route path="beneficiaries" element={<Beneficiaries />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="summary" element={<Summary />} />
        <Route path="bank-charges" element={admin(<BankCharges />)} />
        <Route path="users" element={admin(<UsersPage />)} />
        <Route path="audit" element={admin(<AuditLog />)} />
        <Route path="settings" element={admin(<Settings />)} />
      </Route>
      <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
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
