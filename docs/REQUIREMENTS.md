# Requirements – single-company payout platform

Everything that must be in place to build and run PayNest for **one company** (in the demo: Sharma Logistics) that pays drivers, vendors and staff by IMPS / NEFT from its own bank account.

## 1. What changed from the multi-tenant version

| Removed | Why |
|---|---|
| Super Admin role and screens | One company runs the platform for itself |
| Company onboarding, tenant isolation, suspend tenant | Only one company |
| Platform transaction fee and platform-fee billing | The company does not charge itself |
| Deposit verification queue | The company's own Admins add funds; the bank statement confirms them |
| Pooled account holding other companies' money | Money stays in the company's own account |

**Big benefit:** because the company only pays out its **own** money, the RBI payment-aggregator question that applied to the multi-tenant model does not arise. This is a normal corporate API-banking use case.

## 2. Roles

| Role | Can do |
|---|---|
| **Admin** (e.g. Director, Finance Manager) | Everything a User can, plus: add funds, manage users and limits, bank charges report, audit log, bank & settings (company limits, bank fee rates). 2FA mandatory |
| **User** (e.g. operations staff) | Send payouts within their per-payout and daily limits; add beneficiaries if permitted; view transactions, wallet and business summary |

## 3. Functional scope (MVP)

- Login with optional 2FA (mandatory for Admins), logout that revokes the session, deactivate users.
- **Wallet (payout budget)**: Admin records funds moved into the payout account; ledger with running balance; low-balance alert; daily reconciliation with the real bank balance.
- **Beneficiaries**: add with IFSC validation and optional penny-drop verification; bulk CSV upload with row-level validation; only verified beneficiaries can be paid.
- **Payouts**: IMPS / NEFT with checks: permission, beneficiary verified, IMPS limit (₹5 lakh), per-payout limit (user and company), daily limit (user and company), wallet balance.
- **Wallet deduction** = payout amount + bank fee. Example: ₹10,000 IMPS → **₹10,005**.
- **Lifecycle** `CREATED → PROCESSING → SUCCESS / FAILED / REVERSED`; failures and reversals refund the full deduction; every transaction stores UTR, bank response and timestamps.
- **Transactions** with filters (date, beneficiary, status, mode, user, amount) and CSV / Excel / PDF export.
- **Dashboard**, **business summary** (any date range), **bank-charges report** (daily, to check the bank's monthly debit).
- **Audit log** of every critical action.

## 4. What to collect

### From the company (client)

- Company documents for the bank: Certificate of Incorporation, PAN, GSTIN, **board resolution for API banking**, authorised signatories' KYC.
- A **dedicated current account for payouts** (recommended – keeps payout money separate from operations).
- List of Admins and Users with their per-payout and daily limits.
- Company limits (per payout, per day) and low-balance alert level.
- Beneficiary master list (drivers / vendors / staff) in the CSV template.
- Decisions: second approver (maker–checker) above a threshold? Which payouts need remarks? Accounting export format (e.g. Tally)?
- Brand, domain, logo; who signs off UAT.

### From the bank (API banking package)

- API documentation (sandbox + production), credentials (client ID / secret / API key), authentication and request-signing method, certificates.
- APIs: **account balance**, **account statement**, add / verify beneficiary, **IMPS payout**, **NEFT payout**, **transaction status**, webhook callbacks.
- Limits (IMPS max, daily limit, transactions per day), fee schedule (IMPS / NEFT, failed, reversal, GST), retry and duplicate rules, error codes.
- IP whitelisting for the company's server IPs, reconciliation / statement file format, support and escalation contacts, SLAs.
- The bank's go-live checklist (UAT cases, VAPT report).

### Others

- IFSC data (RBI IFSC master or a lookup API).
- SMS provider with DLT registration (for OTPs / alerts) and an email service.
- Cloud account in an India region with static outgoing IPs; domain and SSL.
- Security auditor for VAPT.

## 5. Technology stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite, React Router, Recharts (this repository's `client/`) |
| Backend | Node.js 22 LTS, NestJS (or Express) + TypeScript |
| Database | PostgreSQL 16 |
| Jobs / sessions | Redis + BullMQ |
| Auth | Argon2/bcrypt, JWT + rotating refresh tokens, TOTP 2FA |
| Hosting | AWS / Azure / GCP India region, static egress IP for the bank whitelist |
| CI/CD, monitoring | GitHub Actions, CloudWatch / Grafana, Sentry |

Estimated cloud cost: about ₹15,000 – ₹35,000 per month (smaller than the multi-tenant version).

## 6. Non-functional requirements

| Area | Target |
|---|---|
| Availability | 99.5 – 99.9% |
| Performance | Payout request accepted < 2 s; pages < 2 s |
| Data integrity | Append-only ledger; wallet always equals the sum of ledger entries and matches the bank balance after reconciliation |
| Security | 2FA for Admins, VAPT before go-live, TLS 1.2+, encryption at rest, masked account numbers |
| Auditability | Immutable audit log, retained at least 8 years |
| Recovery | RPO ≤ 15 min, RTO ≤ 2 hours |

## 7. Main challenges (still apply)

1. **Uncertain payout status** – bank timeouts, duplicate callbacks and late status; must never pay twice or refund wrongly (idempotent references, status polling, strict lifecycle).
2. **Ledger accuracy** – two users paying at the same moment must not overspend; refunds and reversals must balance.
3. **Reconciliation** – the wallet must match the payout account balance every day, including reversals that arrive later.
4. **Bank onboarding time** – credentials, whitelisting, UAT and production approval can take 1–3 months.
5. **Fraud / insider risk** – limits, verified beneficiaries, 2FA, audit log; consider maker–checker for large payouts.
