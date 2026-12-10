# Development Phases – PayNest Multi-Tenant Bank Disbursement Platform

Stack: **React (frontend) + Node.js (backend API) + PostgreSQL (ledger database) + Redis (queues/sessions)**, integrated with one partner bank's corporate API banking for IMPS / NEFT.

Durations below assume a core team of **5–6 people** (see "Team" at the end) and that the bank's API package (documentation + sandbox credentials) arrives during Phase 0. Bank onboarding and UAT sign-off are usually the critical path, not coding.

| # | Phase | Duration | Main outcome |
|---|---|---|---|
| 0 | Discovery, bank onboarding & design | 2–3 weeks | Signed-off scope, bank sandbox access, UI/UX design, architecture |
| 1 | Foundation | 2 weeks | Repos, CI/CD, environments, auth skeleton, database schema |
| 2 | Identity, tenants & access control | 2–3 weeks | Login + 2FA, sessions, roles, company onboarding, users & limits |
| 3 | Wallet & ledger | 2–3 weeks | Double-entry ledger, wallets, deposits and Super Admin credit |
| 4 | Beneficiaries | 2 weeks | Add / verify / bulk-upload beneficiaries, IFSC validation |
| 5 | Payout engine & bank integration | 4–5 weeks | IMPS / NEFT payouts end-to-end against the bank sandbox |
| 6 | Monitoring, reports & billing | 3 weeks | Transactions, dashboards, business summary, daily billing, exports |
| 7 | Security hardening & compliance | 2 weeks (overlaps) | Audit logs, VAPT fixes, IP whitelisting, secrets, data protection |
| 8 | Testing & UAT | 3 weeks | Functional, load and bank UAT sign-off |
| 9 | Go-live & hypercare | 2–3 weeks | Production cut-over, pilot tenants, 24×7 support for first weeks |
| 10 | Phase-2 enhancements | ongoing | Bulk payouts, maker-checker approvals, public API for tenants |

**Total to production: about 5–6 months** (phases overlap; the bank's UAT and production approval add 2–6 weeks depending on the bank).

---

## Phase 0 – Discovery, bank onboarding & design (2–3 weeks)

- Requirement workshops; freeze the MVP scope (this prototype is the baseline).
- **Bank onboarding:** send the API-banking request email (in the requirement document), sign the bank's API agreement, receive sandbox credentials, documentation, error codes, limits and fee schedule. Confirm webhook support, reconciliation files (API / SFTP), IP whitelisting and request-signing rules.
- **Legal / compliance check** (see REQUIREMENTS.md): confirm the regulatory model for holding tenant funds in a pooled account.
- UI/UX: wireframes → high-fidelity designs for every screen (this clickable prototype can be the starting point).
- Architecture, data model, API contract (OpenAPI), non-functional targets (uptime, TPS, RPO/RTO).

**Exit criteria:** signed scope + designs, bank sandbox credentials working with a test "balance" call, architecture approved.

## Phase 1 – Foundation (2 weeks)

- Monorepo (`client/` React, `server/` Node), coding standards, linting, PR reviews.
- CI/CD pipelines, environments: **dev → staging (bank sandbox) → production (bank live)**.
- Cloud infrastructure as code (VPC, private DB subnet, static egress IPs for the bank whitelist, secrets manager, logging, backups).
- PostgreSQL schema v1 with migrations; Redis; job queue (BullMQ).
- Observability: structured logs, metrics, alerting, error tracking.

## Phase 2 – Identity, tenants & access control (2–3 weeks)

- Login with bcrypt/argon2 password hashing, account lockout, password reset.
- Sessions with short-lived access tokens + refresh tokens; **logout revokes the token** (server-side denylist / session store).
- Optional TOTP 2FA (mandatory for Super Admin and Company Admin).
- Role-based access control: Super Admin → Company Admin → Company User; **tenant isolation enforced on every query** (company_id from the token, never from the request body; PostgreSQL row-level security as a second line of defence).
- Super Admin: onboard company (KYC details, fee configuration, limits), suspend/reactivate.
- Company Admin: create users, set per-transaction and daily limits, permissions.

## Phase 3 – Wallet & ledger (2–3 weeks)

- **Double-entry ledger** (append-only `ledger_entries`); wallet balance is derived from the ledger and cached with optimistic locking – never edited directly.
- Deposit intimation by tenant (amount, UTR, date) → Super Admin verifies against the bank statement → wallet credited.
- Separate ledger accounts for payout principal, **bank fee** and **platform fee** so both fees reconcile independently.
- Fee engine: per-tenant percentage or fixed platform fee; bank fee per mode; **no platform fee for the owner company**.

## Phase 4 – Beneficiaries (2 weeks)

- Add / edit / deactivate beneficiaries (name, account number, IFSC, bank).
- IFSC validation (RBI IFSC master or lookup API); optional bank account verification (penny drop / name match) via the bank API.
- Bulk CSV upload with row-level validation report; duplicate detection.
- Respect bank rules: beneficiary registration API, cooling period, maximum beneficiaries.

## Phase 5 – Payout engine & bank integration (4–5 weeks)

- Payout flow: select beneficiary → amount → IMPS/NEFT → validations (permission, user limit, company limit, mode limit, wallet balance, beneficiary status) → **atomic wallet hold** → bank API call.
- Transaction lifecycle: `CREATED → PROCESSING → SUCCESS | FAILED → (REVERSED)` with full status history.
- **Bank adapter** (one module per bank): OAuth/token refresh, request signing/encryption, response parsing, error-code mapping, UTR storage.
- **Idempotency:** unique transaction reference sent to the bank; retries never create a second payment.
- Final status via **bank webhook** (signature verified) with **status-enquiry polling** as fallback for timeouts.
- Automatic refund to wallet on failure or reversal (ledger entries).
- Daily **reconciliation job** against the bank's settlement/reconciliation file; mismatch report for operations.

## Phase 6 – Monitoring, reports & billing (3 weeks)

- Transaction history with filters (date range, beneficiary, amount, mode, status) and CSV / Excel / PDF export.
- Platform-owner dashboard (tenants, total wallet balance, daily payout, revenue, bank fees, success rate + charts).
- Tenant dashboard (wallet, today's payouts, pending, fees, quick actions).
- Business summary for any date range.
- **Daily billing job:** platform-fee report and bank-fee report per tenant, available to Super Admin and Company Admin.

## Phase 7 – Security hardening & compliance (2 weeks, overlaps 5–6)

- Audit logs for every critical action (login, beneficiary added, payout initiated, wallet credited, user created, settings changed) with user, IP and timestamp; append-only.
- OWASP ASVS checks, rate limiting, input validation, CSRF/XSS protection, secure headers.
- Encryption in transit (TLS 1.2+) and at rest; account numbers masked in UI and logs.
- Secrets in a vault; key rotation; least-privilege IAM.
- Optional: IP whitelisting per tenant, device fingerprinting.
- **Third-party VAPT** (penetration test) and fixes – usually required by the bank before production.

## Phase 8 – Testing & UAT (3 weeks)

- Unit tests (fee engine, ledger, limits – 100% of money logic), integration tests against the bank sandbox, end-to-end UI tests.
- Failure testing: bank timeouts, duplicate webhooks, delayed status, partial outages.
- Load test for target volume (e.g. 50+ payouts/second).
- Client UAT with test tenants; **bank UAT sign-off** with sample transactions.

## Phase 9 – Go-live & hypercare (2–3 weeks)

- Production bank credentials, IP whitelisting of production servers, webhook registration.
- Go-live with the owner company and 1–2 pilot tenants, low limits first; then increase.
- Runbooks (failed payout, reconciliation mismatch, bank outage), on-call rota, daily reconciliation review.

## Phase 10 – Enhancements (after go-live)

- Bulk payouts by CSV (sequential execution, per-row status) – listed as "optional future" in the requirements.
- Maker–checker (second approver) for payouts above a threshold.
- Public REST API + webhooks so tenants can integrate their own systems.
- Multiple banks / smart routing, low-balance alerts, SMS/email notifications, monthly GST invoices for platform fees.

---

## Team

| Role | Count | Main phases |
|---|---|---|
| Project manager / business analyst | 1 | All |
| UI/UX designer | 1 (part-time) | 0, 6 |
| React frontend developer | 1–2 | 1–6 |
| Node.js backend developer (fintech / payments experience) | 2 | 1–9 |
| DevOps / cloud engineer | 1 (part-time) | 1, 7, 9 |
| QA engineer (manual + automation) | 1 | 4–9 |
| Security auditor (external VAPT) | vendor | 7 |

## Milestones for the client

1. **M1 – Design sign-off** (end of Phase 0): clickable prototype + designs approved, bank sandbox live.
2. **M2 – Core platform** (end of Phase 4): login, companies, users, wallets, deposits, beneficiaries working on staging.
3. **M3 – Payouts in sandbox** (end of Phase 5): end-to-end IMPS/NEFT with the bank sandbox.
4. **M4 – Feature complete** (end of Phase 7): reports, billing, audit, security fixes.
5. **M5 – Go-live** (end of Phase 9): production payouts for pilot tenants.
