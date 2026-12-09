# Architecture – React + Node.js (single company)

The platform serves **one company**. There is no Super Admin, no tenant onboarding and no platform fee. Company **Admins** run everything; **Users** send payouts within their limits.

## 1. System overview

```mermaid
flowchart LR
  subgraph Company staff
    AD[Admin]
    US[User]
  end
  AD & US --> FE[React web app<br/>client/]
  FE -- HTTPS / JWT --> GW[Load balancer<br/>WAF, rate limiting]
  GW --> API[Node.js API<br/>NestJS + TypeScript]
  API --> AUTH[Auth & roles]
  API --> USR[Users & limits]
  API --> BEN[Beneficiaries]
  API --> WAL[Wallet & ledger]
  API --> PAY[Payout service]
  API --> REP[Reports]
  API --> AUD[Audit log]
  PAY --> Q[(Redis + BullMQ<br/>payout & status jobs)]
  Q --> BANK[Bank adapter<br/>token, signing, retries]
  BANK -- static egress IP, mTLS --> BAPI[Company's bank<br/>API banking]
  BAPI -- webhook --> WH[Webhook receiver]
  WH --> PAY
  REC[Daily reconciliation job] --> BAPI
  REC --> WAL
  AUTH & USR & BEN & WAL & PAY & REP & AUD --> DB[(PostgreSQL)]
```

## 2. How money works

- The company keeps a **dedicated payout current account** at its bank. All payouts leave from this account through the bank API.
- Inside the app this account is represented as a **wallet (payout budget)**. An Admin transfers money from the main operating account to the payout account and records it (amount, UTR, date) → the wallet is credited.
- Every payout deducts **payout amount + bank fee** (IMPS ₹5 / NEFT ₹3 in the demo). Failed or reversed payouts are refunded automatically.
- Each day the wallet is **reconciled with the real bank balance** (balance / statement API). In production, funds added can be confirmed automatically from the bank statement instead of manual entry.

Example: ₹10,000 by IMPS → ₹10,000 + ₹5 bank fee = **₹10,005** deducted.

## 3. Backend modules (`server/`, planned)

| Module | Responsibility |
|---|---|
| `auth` | Login, password hashing, TOTP 2FA (mandatory for Admins), JWT access/refresh tokens, logout (token revocation), lockout |
| `users` | Admin / User roles, per-payout and daily limits, permissions (payouts, beneficiaries), invitations, deactivate |
| `beneficiaries` | CRUD, IFSC validation, penny-drop verification, CSV import |
| `wallet` | Ledger posting, balance, funds added, low-balance alert, daily reconciliation with the bank balance |
| `payouts` | Pre-payout checks, atomic wallet debit, transaction lifecycle, refunds |
| `bank` | Bank adapter: auth token cache, request signing, IMPS/NEFT calls, status enquiry, statement, error mapping |
| `webhooks` | Signature verification, idempotent processing of bank callbacks |
| `reconciliation` | Daily match of bank statement vs. ledger and transactions; mismatch queue |
| `reports` | Transactions, dashboard, business summary, bank-charges report, CSV/Excel/PDF |
| `settings` | Company limits, bank fee rates, low-balance threshold, bank configuration |
| `audit` | Append-only audit events with user, IP, user-agent |

## 4. Data model

```mermaid
erDiagram
  users ||--o{ transactions : initiates
  users ||--o{ funds : adds
  users ||--o{ audit_logs : performs
  beneficiaries ||--o{ transactions : receives
  transactions ||--o{ transaction_events : "status history"
  transactions ||--o{ ledger_entries : posts
  funds ||--|| ledger_entries : posts
```

| Table | Key columns |
|---|---|
| `users` | id, name, email, title, password_hash, role (admin/user), status, mfa_secret, per_txn_limit, daily_limit, permissions (jsonb), last_login_at |
| `sessions` | id, user_id, refresh_token_hash, ip, user_agent, expires_at, revoked_at |
| `ledger_entries` | id, entry_type (DEPOSIT, PAYOUT, BANK_FEE, REFUND), amount numeric(18,2) signed, reference_type, reference_id, narration, created_at – **append-only** |
| `wallet` | single row: balance (cached), version (optimistic lock) |
| `funds` | id, amount, utr, mode, transfer_date, source_account, added_by, added_at, bank_confirmed_at |
| `beneficiaries` | id, name, account_number (encrypted), account_last4, ifsc, bank_name, status, verified_name, bank_beneficiary_id, created_by |
| `transactions` | id (TXNyyyymmddNNNNN), beneficiary_id, amount, mode, bank_fee, total, status, utr, bank_code, bank_message, remarks, idempotency_key, created_by, created_at, updated_at |
| `transaction_events` | id, transaction_id, status, payload (jsonb), created_at |
| `audit_logs` | id, user_id, action, detail, ip, user_agent, created_at – **append-only** |
| `settings` | company profile, per-payout and daily company limits, bank fee rates, low-balance alert, bank configuration (secrets kept in the vault) |

All money is stored as `numeric(18,2)` (never floating point). Because there is only one company, there is no `company_id` on rows and no tenant isolation layer.

## 5. Payout flow

```mermaid
sequenceDiagram
  actor U as User
  participant FE as React app
  participant API as Payout service
  participant DB as PostgreSQL
  participant Q as Job queue
  participant B as Bank API
  U->>FE: Beneficiary, amount, IMPS/NEFT
  FE->>API: POST /payouts (Idempotency-Key)
  API->>DB: BEGIN; lock wallet row
  API->>API: Checks: permission, beneficiary verified, mode limit,<br/>user & company limits, balance ≥ amount + bank fee
  API->>DB: INSERT transaction (CREATED)<br/>ledger: −amount, −bank fee; COMMIT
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
- **Atomic debit** – balance check and ledger debit happen in one database transaction with a row lock, so two parallel payouts cannot overspend.
- **Timeout handling** – a bank timeout is *not* a failure; the transaction stays PROCESSING until the status-enquiry API or reconciliation confirms the result.
- **Reversal** – a SUCCESS later returned by the beneficiary bank becomes REVERSED with a REFUND ledger entry.

## 6. REST API (main endpoints)

| Method | Path | Role |
|---|---|---|
| POST | `/auth/login`, `/auth/mfa/verify`, `/auth/refresh`, `/auth/logout` | all |
| GET/POST/PATCH | `/users`, `/users/:id` | admin |
| GET/POST/DELETE | `/beneficiaries`, `/beneficiaries/:id`, `/beneficiaries/:id/verify`, `/beneficiaries/import` | users with beneficiary permission |
| POST | `/payouts` (Idempotency-Key header), GET `/payouts/:id`, POST `/payouts/:id/status-enquiry` | users with payout permission |
| GET | `/transactions?from&to&status&mode&beneficiary&user&min&max`, `/transactions/export?format=csv|xlsx|pdf` | all |
| GET | `/wallet`, `/wallet/ledger`, `/wallet/funds` | all |
| POST | `/wallet/funds` | admin |
| GET | `/reports/dashboard`, `/reports/summary`, `/reports/bank-charges` | all / admin |
| GET | `/audit-logs` | admin |
| GET/PUT | `/settings/limits`, `/settings/bank-fees`, `/settings/bank` | admin |
| POST | `/webhooks/bank` (signature verified, IP-restricted) | bank |

## 7. Security checklist

- Password hashing (Argon2id / bcrypt), lockout after failed attempts, TOTP 2FA (mandatory for Admins).
- Short-lived JWT access token + rotating refresh token stored HTTP-only; logout revokes the session.
- Role checks (admin / user) and per-user permissions on every request.
- Encryption: TLS 1.2+, encrypted account numbers at rest, masked in UI and logs.
- Bank credentials, signing keys and certificates in a secrets vault; static egress IPs; mTLS if the bank requires it.
- Webhook signature verification and replay protection.
- Rate limiting, input validation, secure headers, CSRF protection, dependency scanning, VAPT before go-live.
- Append-only audit log: user_login, beneficiary_added, payout_initiated, wallet_credited, user_created, settings_updated …
- Optional: maker–checker (second Admin approval) above a threshold, IP whitelisting for office networks.
