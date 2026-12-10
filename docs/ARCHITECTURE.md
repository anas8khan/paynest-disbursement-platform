# Architecture – React + Node.js

## 1. System overview

```mermaid
flowchart LR
  subgraph Users
    SA[Super Admin]
    CA[Company Admin]
    CU[Company User]
  end
  SA & CA & CU --> FE[React web app<br/>client/]
  FE -- HTTPS / JWT --> GW[API gateway / load balancer<br/>WAF, rate limiting]
  GW --> API[Node.js API<br/>NestJS + TypeScript]
  API --> AUTH[Auth & RBAC]
  API --> TEN[Companies & users]
  API --> BEN[Beneficiaries]
  API --> WAL[Wallet & ledger]
  API --> PAY[Payout service]
  API --> REP[Reports & billing]
  API --> AUD[Audit log]
  PAY --> Q[(Redis + BullMQ<br/>payout & status jobs)]
  Q --> BANK[Bank adapter<br/>token, signing, retries]
  BANK -- static egress IP, mTLS --> BAPI[Partner bank<br/>API banking]
  BAPI -- webhook --> WH[Webhook receiver]
  WH --> PAY
  REC[Daily reconciliation job] --> BAPI
  REC --> WAL
  AUTH & TEN & BEN & WAL & PAY & REP & AUD --> DB[(PostgreSQL<br/>ledger database)]
```

## 2. Backend modules (`server/`, planned)

| Module | Responsibility |
|---|---|
| `auth` | Login, password hashing, TOTP 2FA, JWT access/refresh tokens, logout (token revocation), lockout |
| `rbac` | Roles (super_admin, company_admin, company_user), permissions, tenant scoping guard |
| `companies` | Onboarding, KYC fields, fee configuration, company limits, suspend/activate |
| `users` | Users per company, per-transaction and daily limits, invitations |
| `beneficiaries` | CRUD, IFSC validation, penny-drop verification, CSV import |
| `wallet` | Ledger posting, balances, deposits, Super Admin credit |
| `fees` | Bank fee per mode, platform fee per tenant (percent / fixed), owner exemption |
| `payouts` | Validation, wallet hold, transaction lifecycle, refunds |
| `bank` | Adapter per bank: auth token cache, request signing, IMPS/NEFT calls, status enquiry, error mapping |
| `webhooks` | Signature verification, idempotent processing of bank callbacks |
| `reconciliation` | Daily match of bank settlement file vs. transactions; mismatch queue |
| `reports` | Transactions, business summary, dashboards, daily billing, CSV/Excel/PDF |
| `audit` | Append-only audit events with user, IP, user-agent |

## 3. Data model

```mermaid
erDiagram
  companies ||--o{ users : has
  companies ||--|| wallets : owns
  companies ||--o{ beneficiaries : registers
  companies ||--o{ transactions : makes
  companies ||--o{ deposits : submits
  wallets ||--o{ ledger_entries : records
  transactions ||--o{ transaction_events : "status history"
  transactions ||--o{ ledger_entries : posts
  users ||--o{ audit_logs : performs
  roles ||--o{ users : assigned
```

| Table | Key columns |
|---|---|
| `companies` | id, legal_name, type (owner/tenant), status, pan, gstin, fee_type, fee_value, per_txn_limit, daily_limit, created_at |
| `users` | id, company_id, name, email, password_hash, role, status, mfa_secret, per_txn_limit, daily_limit, permissions (jsonb), last_login_at |
| `roles` | id, name, permissions |
| `sessions` | id, user_id, refresh_token_hash, ip, user_agent, expires_at, revoked_at |
| `wallets` | id, company_id, balance (cached), version (optimistic lock) |
| `ledger_entries` | id, wallet_id, entry_type (DEPOSIT, PAYOUT, BANK_FEE, PLATFORM_FEE, REFUND), amount (numeric(18,2), signed), reference_type, reference_id, narration, created_at – **append-only** |
| `deposits` | id, company_id, amount, utr, mode, deposit_date, status (pending/credited/rejected), submitted_by, verified_by, verified_at, note |
| `beneficiaries` | id, company_id, name, account_number (encrypted), account_last4, ifsc, bank_name, status, verified_name, bank_beneficiary_id, created_by |
| `transactions` | id (TXNyyyymmddNNNNN), company_id, beneficiary_id, amount, mode, bank_fee, platform_fee, total, status, utr, bank_code, bank_message, idempotency_key, created_by, created_at, updated_at |
| `transaction_events` | id, transaction_id, status, payload (jsonb), created_at |
| `bank_fees` / `platform_fees` | Daily aggregates per company for billing (or materialised views over `ledger_entries`) |
| `audit_logs` | id, company_id, user_id, action, detail, ip, user_agent, created_at – **append-only** |
| `settings` | bank fee rates, mode limits, bank configuration (secrets kept in the vault) |

All money is stored as `numeric(18,2)` (never floating point). Tenant tables carry `company_id`, protected by PostgreSQL row-level security.

## 4. Payout flow

```mermaid
sequenceDiagram
  actor U as Company user
  participant FE as React app
  participant API as Payout service
  participant DB as PostgreSQL
  participant Q as Job queue
  participant B as Bank API
  U->>FE: Beneficiary, amount, IMPS/NEFT
  FE->>API: POST /payouts (Idempotency-Key)
  API->>DB: BEGIN; lock wallet row
  API->>API: Checks: permission, beneficiary, mode limit,<br/>per-txn & daily limits, balance ≥ amount + fees
  API->>DB: INSERT transaction (CREATED)<br/>ledger: −amount, −bank fee, −platform fee; COMMIT
  API->>Q: enqueue send-payout
  API-->>FE: 202 Accepted (TXN id)
  Q->>B: IMPS/NEFT request (reference = TXN id, signed)
  B-->>Q: Accepted / pending
  Q->>DB: status PROCESSING
  B-->>API: Webhook: SUCCESS + UTR / FAILED + code
  API->>DB: status SUCCESS (store UTR)<br/>or FAILED + ledger REFUND
  Note over Q,B: No webhook within N minutes →<br/>status-enquiry API polling
```

Key safeguards:

- **Idempotency** – the transaction ID is the bank reference; a retried request or a duplicate webhook can never pay or refund twice.
- **Atomic hold** – balance check and ledger debit happen in one database transaction with a row lock, so two parallel payouts cannot overspend.
- **Timeout handling** – a bank timeout is *not* a failure; the transaction stays PROCESSING until the status-enquiry API or reconciliation confirms the result.
- **Reversal** – a SUCCESS later returned by the beneficiary bank becomes REVERSED with a REFUND ledger entry.

## 5. REST API (main endpoints)

| Method | Path | Role |
|---|---|---|
| POST | `/auth/login`, `/auth/mfa/verify`, `/auth/refresh`, `/auth/logout` | all |
| GET/POST/PATCH | `/admin/companies`, `/admin/companies/:id` | super_admin |
| GET/POST | `/admin/deposits`, `/admin/deposits/:id/credit`, `/admin/deposits/:id/reject` | super_admin |
| GET/PUT | `/admin/settings/bank`, `/admin/settings/fees` | super_admin |
| GET/POST/PATCH | `/users`, `/users/:id` | company_admin |
| GET/POST/DELETE | `/beneficiaries`, `/beneficiaries/:id`, `/beneficiaries/:id/verify`, `/beneficiaries/import` | company users |
| POST | `/payouts` (Idempotency-Key header), GET `/payouts/:id`, POST `/payouts/:id/status-enquiry` | company users |
| GET | `/transactions?from&to&status&mode&beneficiary&min&max`, `/transactions/export?format=csv|xlsx|pdf` | all (scoped) |
| GET/POST | `/wallet`, `/wallet/ledger`, `/wallet/deposits` | company users |
| GET | `/reports/summary`, `/reports/billing/platform-fees`, `/reports/billing/bank-fees`, `/reports/dashboard` | scoped |
| GET | `/audit-logs` | super_admin, company_admin |
| POST | `/webhooks/bank` (signature verified, IP-restricted) | bank |

## 6. Security checklist

- Password hashing (Argon2id / bcrypt), lockout after failed attempts, TOTP 2FA.
- Short-lived JWT access token + rotating refresh token stored HTTP-only; logout revokes the session.
- RBAC + tenant scoping on every request; row-level security in PostgreSQL.
- Encryption: TLS 1.2+, encrypted account numbers at rest, masked in UI and logs.
- Bank credentials, signing keys and certificates in a secrets vault; static egress IPs; mTLS if the bank requires it.
- Webhook signature verification and replay protection.
- Rate limiting, input validation, secure headers, CSRF protection, dependency scanning, VAPT before go-live.
- Append-only audit log: user_login, beneficiary_added, payout_initiated, wallet_credited, user_created, settings_updated …
