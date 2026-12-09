# Development Phases – single-company payout platform

Stack: **React (frontend) + Node.js (backend) + PostgreSQL + Redis**, integrated with the company's bank (corporate API banking) for IMPS / NEFT.

Removing the Super Admin and multi-tenancy cuts roughly **20–25 %** of the effort: no tenant onboarding, tenant isolation, deposit verification queue, platform-fee engine or platform billing. Durations assume a core team of **4–5 people**; bank onboarding and UAT remain the critical path.

| # | Phase | Duration | Main outcome |
|---|---|---|---|
| 0 | Discovery, bank onboarding & design | 2 weeks | Signed-off scope, bank sandbox access, final designs |
| 1 | Foundation | 1–2 weeks | Repos, CI/CD, environments, database schema |
| 2 | Login, users & limits | 2 weeks | Login + 2FA, sessions, Admin/User roles, limits and permissions |
| 3 | Wallet & ledger | 2 weeks | Ledger, funds added, low-balance alert, bank balance check |
| 4 | Beneficiaries | 2 weeks | Add / verify / bulk-upload beneficiaries, IFSC validation |
| 5 | Payout engine & bank integration | 4 weeks | IMPS / NEFT end-to-end against the bank sandbox |
| 6 | Reports & dashboard | 2 weeks | Transactions, dashboard, business summary, bank-charges report, exports |
| 7 | Security, audit & reconciliation | 2 weeks (overlaps) | Audit log, daily reconciliation, VAPT fixes |
| 8 | Testing & UAT | 2–3 weeks | Functional, failure and load tests; client and bank UAT |
| 9 | Go-live & hypercare | 2 weeks | Production cut-over with low limits, then ramp up |
| 10 | Enhancements | ongoing | Bulk payouts, maker–checker, Tally export, notifications |

**Total to production: about 4–5 months.**

## Phase details

**0 – Discovery & bank onboarding.** Freeze scope (this prototype is the baseline). Send the API-banking request to the bank, sign the agreement, get sandbox credentials. Decide limits, roles, maker–checker and accounting export.

**1 – Foundation.** Monorepo (`client/` React, `server/` Node), CI/CD, dev / staging (bank sandbox) / production (bank live), infrastructure as code with static egress IPs, secrets manager, logging and backups.

**2 – Login, users & limits.** Password hashing, lockout, password reset, JWT + refresh tokens, logout revokes the session, TOTP 2FA (mandatory for Admins). Admin manages users, per-payout and daily limits, permissions; company-wide limits in settings.

**3 – Wallet & ledger.** Append-only ledger; wallet balance derived from it with optimistic locking. Admin records funds moved to the payout account; bank balance / statement API confirms them. Low-balance alert.

**4 – Beneficiaries.** CRUD, IFSC validation, penny-drop verification via the bank, CSV import with row-level report, duplicate detection, bank beneficiary-registration rules (cooling period).

**5 – Payout engine & bank integration.** Pre-payout checks, atomic wallet debit, lifecycle `CREATED → PROCESSING → SUCCESS | FAILED → REVERSED`, bank adapter (token, signing, error mapping, UTR), idempotent references, webhook + status polling, automatic refunds.

**6 – Reports & dashboard.** Transactions with filters and CSV / Excel / PDF export, dashboard, business summary, daily bank-charges report.

**7 – Security, audit & reconciliation.** Audit log for every critical action, daily reconciliation of ledger vs. bank statement with a mismatch report, OWASP checks, rate limiting, encryption, third-party VAPT.

**8 – Testing & UAT.** Unit tests for all money logic, integration tests against the sandbox, failure tests (timeouts, duplicate webhooks, late status), load test, client UAT, bank UAT sign-off.

**9 – Go-live.** Production credentials and IP whitelisting, webhook registration, go-live with low limits and a few beneficiaries, then increase; runbooks and support.

## Team

| Role | Count |
|---|---|
| Project manager / business analyst | 1 (part-time) |
| UI/UX designer | 1 (part-time, phases 0 and 6) |
| React developer | 1 |
| Node.js developer with payments experience | 1–2 |
| DevOps (part-time) and QA engineer | 1 + 1 |
| VAPT vendor | external |

## Milestones

1. **M1 – Design sign-off** (end of Phase 0): prototype approved, bank sandbox live.
2. **M2 – Core** (end of Phase 4): login, users, wallet, beneficiaries on staging.
3. **M3 – Payouts in sandbox** (end of Phase 5).
4. **M4 – Feature complete** (end of Phase 7).
5. **M5 – Go-live** (end of Phase 9).
