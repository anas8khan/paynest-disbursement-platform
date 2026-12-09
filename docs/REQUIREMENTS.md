# Requirements to Build the Platform

Everything that must be in place – business, bank, legal, technical and people – to build and run the PayNest multi-tenant IMPS / NEFT disbursement platform.

## 1. Business & legal

| Item | Why it is needed | Owner |
|---|---|---|
| Registered company (platform owner) with a **current account** at the partner bank | All tenant deposits arrive in, and all payouts leave from, this pooled account | Client |
| **Regulatory confirmation** from a legal / compliance advisor | The platform holds money for other companies and pays out on their behalf. Confirm whether this model needs an RBI authorisation (for example under the Payment Aggregator / payment-system guidelines), or should run under the bank's own sponsorship / escrow arrangement, before going live | Client + legal advisor |
| Tenant agreement (terms of service) | Defines prepaid wallet rules, fees, limits, refunds, liability and data use | Client + legal |
| Tenant KYC / KYB process | PAN, GSTIN, certificate of incorporation, authorised signatory, board resolution – stored per tenant | Client |
| Fee policy | Platform fee per tenant (percentage or fixed), GST on platform fees, invoicing | Client |
| AML / fraud policy | Monitoring of unusual payouts, limits, beneficiary screening | Client |
| Data protection | Compliance with India's DPDP Act 2023 for personal data of users and beneficiaries | Client + dev team |

## 2. From the bank (API banking package)

The requirement document already contains the request email. The development team needs:

- **API documentation** for sandbox and production: endpoints, request/response formats, authentication, error codes, sample calls.
- **Sandbox credentials**: client ID, client secret, API key, token endpoint, test beneficiary accounts, sample UTRs.
- **Mandatory APIs**: account balance, add beneficiary, verify beneficiary (penny drop), IMPS payout, NEFT payout, transaction status, transaction enquiry.
- **Helpful APIs**: webhook / callback for status changes, bulk payout, account statement.
- **Security rules**: encryption, request signing / hashing method, client SSL certificate (mTLS) if required.
- **IP whitelisting**: the bank whitelists the platform's static production (and backup) server IPs.
- **Limits**: max IMPS amount (typically ₹5 lakh), NEFT limits, daily payout limit, transactions per day.
- **Fees**: IMPS / NEFT fee per transfer, fee for failed / reversed transactions, GST, monthly API charges, minimum commitments.
- **Beneficiary rules**: registration needed before payout? cooling period? maximum beneficiaries?
- **Retry & idempotency rules**: is retry allowed after timeout? how are duplicates detected?
- **Reconciliation**: daily transaction / settlement file format, delivery method (API or SFTP), UTR availability.
- **Support**: integration contact, technical support, escalation contact for failed payouts, SLAs (uptime, response time, NEFT settlement cycle).
- **Compliance documents** the bank may ask for: board resolution for API banking, AML declaration, use-case note, VAPT report.

## 3. Functional scope (MVP)

| Module | Super Admin | Company Admin | Company User |
|---|---|---|---|
| Login, 2FA, logout (token revoked) | ✓ | ✓ | ✓ |
| Onboard / suspend companies, set platform fee & limits | ✓ | | |
| Verify deposits and credit wallets | ✓ | | |
| Bank integration settings, bank fee rates | ✓ | | |
| Users & limits (per payout, per day, permissions) | | ✓ | |
| Beneficiaries – add, verify, bulk CSV upload | | ✓ | ✓ (if permitted) |
| Initiate IMPS / NEFT payouts | ✓ (own company, no platform fee) | ✓ | ✓ (within limits) |
| Wallet and ledger, add-funds intimation | ✓ (all) | ✓ | view |
| Transactions with filters + CSV / Excel / PDF export | ✓ (all companies) | ✓ | ✓ |
| Dashboards | Platform dashboard | Company dashboard | Company dashboard |
| Business summary (date range) | ✓ | ✓ | ✓ |
| Daily billing: platform-fee and bank-fee reports | ✓ | ✓ | |
| Audit logs | ✓ (all) | ✓ (own company) | |

Rules implemented in the prototype and required in production:

- Wallet deduction = **payout amount + bank fee + platform fee**; the owner company pays no platform fee.
- Example: ₹10,000 IMPS, 0.6% fee → ₹10,000 + ₹5 + ₹60 = **₹10,065**.
- Pre-payout checks: permission, beneficiary verified, mode limit (IMPS ≤ ₹5 lakh), per-transaction limit, user daily limit, company daily limit, wallet balance.
- Lifecycle `CREATED → PROCESSING → SUCCESS / FAILED / REVERSED`; failures and reversals refund the full deduction.
- Every transaction stores UTR, bank response code/message and timestamps.

## 4. Technology stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | React 18 + Vite, React Router, Recharts | This repository's `client/` |
| UI exports | CSV, Excel (.xlsx), PDF (jsPDF) | Large exports should be generated on the server |
| Backend | Node.js 22 LTS, **NestJS** (or Express) + TypeScript | Modular services, OpenAPI docs |
| Database | **PostgreSQL 16** | ACID transactions for the ledger; row-level security for tenant isolation |
| Cache / sessions / queues | Redis + BullMQ | Token denylist, rate limits, payout and status-poll jobs |
| Auth | Argon2/bcrypt hashing, JWT access + rotating refresh tokens, TOTP 2FA | |
| Files | S3-compatible storage | CSV uploads, generated reports, KYC documents |
| Email / SMS | SES / SendGrid, SMS gateway | Invites, OTP, alerts |
| Hosting | AWS / Azure / GCP in an **India region** | Static egress IP (NAT) for bank whitelisting |
| CI/CD | GitHub Actions | Tests, build, deploy to staging and production |
| Monitoring | CloudWatch / Grafana + Sentry | Alerts for failed payouts, stuck transactions, low bank balance |

## 5. Infrastructure

- Three environments: **development**, **staging** (bank sandbox), **production** (bank live).
- Production: 2+ API instances behind a load balancer, managed PostgreSQL with automated backups and point-in-time recovery, Redis, private subnets.
- **Static outbound IPs** (NAT gateway) registered with the bank.
- Secrets manager for bank credentials, signing keys and certificates.
- Domain + TLS certificates (e.g. `app.paynest.in`, `api.paynest.in`), WAF.
- Estimated cloud cost: roughly ₹25,000 – ₹60,000 per month at launch, depending on provider and volume.

## 6. Non-functional requirements

| Area | Target |
|---|---|
| Availability | 99.9% for the platform (bank SLA applies to settlement) |
| Performance | Payout request accepted < 2 s; dashboards < 2 s for 30 days of data |
| Throughput | 50+ payouts / second at peak (queue-based) |
| Data integrity | Ledger is append-only; every rupee traceable to a deposit, payout, fee or refund |
| Security | OWASP ASVS L2, VAPT before go-live, TLS 1.2+, encryption at rest, masked account numbers |
| Auditability | Immutable audit log retained for at least 8 years (financial records) |
| Recovery | RPO ≤ 5 min, RTO ≤ 1 hour |

## 7. People

PM/BA, UI/UX designer, 1–2 React developers, 2 Node.js developers with payments experience, part-time DevOps, QA engineer, external VAPT vendor. See [DEVELOPMENT-PHASES.md](./DEVELOPMENT-PHASES.md) for the plan.

## 8. Inputs needed from the client before development starts

1. Partner bank name and the API banking package (section 2).
2. Legal / compliance confirmation of the operating model (section 1).
3. Final fee structure, default limits and the list of pilot tenants.
4. Brand name, domain and logo (the prototype uses "PayNest" as a placeholder).
5. Cloud account (or approval for the development team to create one).
6. A single decision-maker for scope and UAT sign-off.
