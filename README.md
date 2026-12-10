# PayNest – Multi-Tenant Bank Disbursement Platform

A secure, multi-tenant **IMPS / NEFT payout platform**. The platform owner keeps one pooled bank account; tenant companies pre-fund a virtual wallet and their users pay registered beneficiaries, with bank fees and platform fees tracked separately.

**Live clickable prototype:** https://anas8khan.github.io/paynest-disbursement-platform/

> This repository currently contains the **React UI prototype** with realistic demo data. It runs entirely in the browser – no backend, no real bank and no real money. The Node.js backend is planned in [docs/DEVELOPMENT-PHASES.md](docs/DEVELOPMENT-PHASES.md).

## Demo accounts

Password for every account: **`Demo@123`** · 2FA code: **`246810`**

| Role | Email | What to try |
|---|---|---|
| Super Admin (platform owner) | `superadmin@paynest.in` | Platform dashboard, onboard a company, verify deposits and credit wallets, all transactions, daily billing, audit logs, bank settings |
| Company Admin | `rohit@sharmalogistics.in` | Payouts, beneficiaries (add / verify / CSV upload), wallet & add funds, users & limits, fee reports |
| Company User | `neha@sharmalogistics.in` | Payouts within ₹1 lakh per transaction and ₹10 lakh per day |
| Company User (restricted) | `imran@sharmalogistics.in` | Cannot add beneficiaries; ₹50,000 per payout |
| Company Admin | `kavita@greenleafagro.in` | A second tenant – shows data isolation between companies |

Demo data is generated for the last 30 days relative to today and saved in your browser. Use **Reset demo data** in the sidebar to start again.

## What the prototype covers

- **Login** with optional 2FA, role-based dashboards, logout.
- **Super Admin:** platform dashboard (tenants, total wallet balance, daily payout, revenue, bank fees, success rate, charts), company onboarding wizard with fee configuration (percentage or fixed) and limits, suspend/reactivate, deposit verification and wallet credit, all transactions, daily billing reports, audit logs, bank integration settings and bank fee rates.
- **Tenant:** dashboard with quick actions, new payout with live fee breakdown and pre-payout checks, live status tracking (CREATED → PROCESSING → SUCCESS / FAILED with automatic refund), beneficiaries with IFSC lookup and penny-drop verification, bulk CSV upload with row validation, wallet ledger with running balance, add-funds flow, transactions with filters, business summary, users & limits, activity log.
- **Exports:** CSV, Excel (.xlsx) and PDF for transactions, billing, ledger, summary and audit logs.
- **Fee rules:** wallet deduction = amount + bank fee (IMPS ₹5 / NEFT ₹3) + platform fee; the owner company pays no platform fee. Example: ₹10,000 IMPS at 0.6% → **₹10,065**.

## Documents

- [Development phases](docs/DEVELOPMENT-PHASES.md) – 10 phases, timeline (~5–6 months to production), team and milestones.
- [Requirements](docs/REQUIREMENTS.md) – business/legal, bank API package, functional scope, tech stack, infrastructure, non-functional targets.
- [Architecture](docs/ARCHITECTURE.md) – system diagram, backend modules, data model, payout sequence, REST API, security checklist.

## Run locally

```bash
cd client
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in client/dist
```

## Project structure

```
client/                 React 18 + Vite prototype
  src/pages/admin/      Super Admin screens
  src/pages/tenant/     Company Admin / User screens
  src/pages/            Shared screens (transactions, billing, summary, audit)
  src/store/            Demo data generator + in-browser store (replaced by the Node API later)
  src/utils/            Fee engine, payout rules, IFSC lookup, exports, reports
docs/                   Phases, requirements and architecture
server/                 Node.js API (Phase 1 onwards – not yet created)
```

## Deploying the prototype

The live demo is served by GitHub Pages from the `gh-pages` branch (the build output of `client/`). To publish a new version: `cd client && npm run build`, then push the contents of `client/dist` to the `gh-pages` branch.
