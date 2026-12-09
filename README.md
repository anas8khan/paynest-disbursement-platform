# PayNest – Bank Payout Platform (single company)

A secure web app for **one company** to pay drivers, vendors and staff straight to their bank accounts by **IMPS / NEFT** – with a payout wallet, per-user limits, beneficiary verification, live payout status with bank UTR, reports and a full audit trail.

**Live clickable prototype:** https://anas8khan.github.io/paynest-disbursement-platform/

> This repository contains the **React UI prototype** with realistic demo data for a sample company (Sharma Logistics). It runs entirely in the browser – no backend, no real bank and no real money. The Node.js backend is planned in [docs/DEVELOPMENT-PHASES.md](docs/DEVELOPMENT-PHASES.md).
>
> The earlier **multi-tenant version** (Super Admin + many companies + platform fee) is kept in git tag [`v0.1-multi-tenant`](https://github.com/anas8khan/paynest-disbursement-platform/tree/v0.1-multi-tenant).

## Demo accounts

Password for every account: **`Demo@123`** · 2FA code: **`246810`**

| Role | Email | What to try |
|---|---|---|
| Admin (Director) | `rohit@sharmalogistics.in` | Everything: payouts, add funds, users & limits, bank charges, audit log, bank & settings |
| Admin (Finance) | `priya@sharmalogistics.in` | Second Admin |
| User | `neha@sharmalogistics.in` | Payouts up to ₹1 lakh each and ₹10 lakh a day |
| User (restricted) | `imran@sharmalogistics.in` | ₹50,000 per payout; cannot add beneficiaries |
| Deactivated user | `deepak@sharmalogistics.in` | Login is blocked |

Demo data covers the last 30 days relative to today and is saved in your browser. Use **Reset demo data** in the sidebar to start again.

## How money works

1. The company keeps a dedicated **payout current account** at its bank; inside the app it is the **wallet**.
2. An **Admin adds funds** (moves money from the main account to the payout account and records the UTR).
3. Each payout deducts **amount + bank fee** (IMPS ₹5 / NEFT ₹3). Example: ₹10,000 IMPS → **₹10,005**.
4. Failed or reversed payouts are **refunded automatically**; the wallet is reconciled daily with the real bank balance.

## What the prototype covers

- **Login** with 2FA for Admins, role-based menus, deactivated users blocked.
- **Dashboard:** wallet, today's payouts, pending, bank charges, success rate, charts, top beneficiaries, quick actions, low-balance alert.
- **New payout** with live wallet deduction, 7 pre-payout checks, confirm step and live status (CREATED → PROCESSING → SUCCESS / FAILED with refund).
- **Beneficiaries:** IFSC lookup, penny-drop verification, bulk CSV upload with row validation.
- **Transactions** with filters (date, status, mode, user, amount, search), detail drawer with bank response and lifecycle, status enquiry.
- **Wallet:** add funds (Admin), ledger with running balance, funds history.
- **Business summary**, **bank-charges report**, **users & limits**, **audit log**, **bank & settings** (company limits, bank fee rates, bank integration).
- **Exports:** CSV, Excel (.xlsx) and PDF.

## Documents

- [Requirements](docs/REQUIREMENTS.md) – what changed from the multi-tenant version, roles, scope, what to collect from the company and the bank, stack, challenges.
- [Development phases](docs/DEVELOPMENT-PHASES.md) – 10 phases, ~4–5 months to production, team and milestones.
- [Architecture](docs/ARCHITECTURE.md) – system diagram, modules, data model, payout sequence, REST API, security checklist.

## Run locally

```bash
cd client
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in client/dist
```

## Project structure

```
client/               React 18 + Vite prototype
  src/pages/          Screens (dashboard, payout, beneficiaries, transactions, wallet, reports, users, audit, settings)
  src/store/          Demo data generator + in-browser store (replaced by the Node API later)
  src/utils/          Fee rules, payout checks, IFSC lookup, exports, reports
docs/                 Requirements, phases and architecture
server/               Node.js API (Phase 1 onwards – not yet created)
```

## Deploying the prototype

The live demo is served by GitHub Pages from the `gh-pages` branch (the build output of `client/`). To publish: `cd client && npm run build`, then push the contents of `client/dist` to the `gh-pages` branch.
