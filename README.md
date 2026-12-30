# Leopard Nest — Operations Hub
Private ERP foundation for the Leopard Nest Yala property. **Version 0.1.0; implementation milestone, not a production accounting system.**

## Start the local demonstration
Requires Node.js 22+ (tested with Node 24), npm, and a terminal.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The demonstration uses fictional records, is enabled only in development, and writes changes to .demo-data/state.json. It does not use real Leopard Nest balances. Stop the server and remove .demo-data to reset the demo. Never expose the dev server to the public internet. No original workbook contents are embedded in the app.

## Connect real MongoDB Atlas
1. Create an Atlas cluster that supports transactions (replica set) and a least-privilege database user. Configure a narrow network allowlist.
2. Set the following in .env.local (and in your Vercel project's encrypted environment variables for deployment):
   - DEMO_MODE=false
   - MONGODB_URI=your private connection string
   - MONGODB_DB=leopard_nest_erp
3. Create an administrator and indexes. Supply ADMIN_EMAIL and ADMIN_PASSWORD (14+ chars) via a secure terminal/environment; never save the password to source control.
   ```bash
   node --env-file=.env.local --import tsx scripts/create-admin.ts
   ```
   The script reads ADMIN_EMAIL/ADMIN_PASSWORD from the shell. The password is bcrypt-hashed in MongoDB; no default account is created.
   For a deployed setup, add `ADMIN_SETUP_KEY` (a random secret of at least 32 characters) to the Vercel project's encrypted environment variables and redeploy. On `/login`, choose **Create account** and then **Administrator setup**; enter the key to create the initial Admin account. This option is available only when no Admin exists. Remove `ADMIN_SETUP_KEY` from Vercel and redeploy immediately after the account is created. Regular signup continues to create read-only Auditor accounts.
4. Run npm run dev, sign in and begin with verified opening balances. In deployed production: npm run build then npm start, or import the repository into Vercel and configure environment variables. HTTPS is required for secure production cookies.
5. Do not use the live application until the financial workflow, security, Atlas transactions/concurrency, and migrated balances have been independently tested and approved.

## Built in this milestone
- Next.js App Router, React, TypeScript, native MongoDB driver, Lucide icons, Zod, ExcelJS, custom CSS.
- Responsive workspace with left navigation, quick action buttons, module search, month filter, dashboard charts, light/dark/system themes.
- Cash movement drafts: receipts, opening balances, external expenses and inter-account transfers; draft edit/delete, immutable posting and reversal with an audit event; reports exclude internal transfers from consolidated external receipts/expenses.
- Department balance drill-down, CSV exports, status/search filters and client pagination.
- CRUD on suppliers, catalogue/stock-count records, purchase-order records, staff/guest meal plans, fuel logs, maintenance requests and budgets.
- Single-item purchase order status transitions including submission/approval. Server-side manager approval and self-approval restrictions except in local demo; approval does not post cash or inventory.
- Booking-income workspace for Admins and invited Branch Managers: reservation details, payment status, monthly booking-value summaries, guest bills, and browser print / Save as PDF. Branch Managers can create and edit bookings; only Admins can delete them. Admins create one-use Branch Manager invitation codes from Settings; codes expire after seven days.
- Booking totals are operational bill values, not verified or posted cash receipts, and do not alter cash-ledger reports. The workbook is used as a field/template reference only; historical booking rows and expenses are not imported.
- Password login, public self-registration with bcrypt-hashed passwords and read-only Auditor access, hashed session tokens, logout, basic email login throttling, and fixed server permissions.
- Workbook audit and upload/staging: keep file hash, sheet/row, cell values and basic flags; duplicate file protection; view staged rows 50 at a time.
- Basic audit log of successful record/ledger mutations. Safe CSV formula escaping.
- MongoDB repository persists records in separate collections. A shared write lock plus snapshot transaction serialises balance-sensitive changes. Demo storage is development-only.

## Data model
| Collection | Purpose |
|---|---|
| movements | One document per cash event, source/destination, exact integer minor units, status, reversal reference |
| records | Discriminated operational CRUD records by module |
| bookings | Guest reservation details and LKR bill line amounts; separate from cash movements |
| imports | Original source cell review rows, file hash and metadata |
| audit | Actor/action/entity/before/after/change time |
| users | bcrypt user credentials and fixed role |
| sessions | Hashed session tokens and expiration |
| loginAttempts | Short-lived sign-in attempt records |
| branchManagerInvites | Hashed, expiring, one-use invitation codes |
| writeLocks | Serialises state mutation transactions |

A transfer has two internal cash legs in the same atomic document. A receipt has an external source and internal destination; expense has internal source and external destination. Opening balances are excluded from external receipts and expenses. Posted original records remain in cash computation when reversed; a separate opposite movement cancels the impact. This is an operational cash ledger, not a complete general ledger or statutory accounting solution.

## Test commands
```bash
npm run check
npm test
npm run build
```
The test scripts tests/api-smoke.cjs and tests/smoke.cjs expect a local demo server on port 3000 and the original beverage workbook at the documented relative path. API smoke mutates demo records; reset the demo after testing. For the browser smoke install Playwright Chromium using npx playwright install chromium and use its executable (set CHROMIUM_PATH if using a local executable). Do not run smoke tests on live MongoDB data.

## Workbook audit
See docs/workbook-analysis.md and docs/workbook-audit.json for every source workbook and worksheet summary. To repeat the offline audit, install Python openpyxl and run:
```bash
python scripts/audit_workbooks.py /path/to/workbooks --output docs/workbook-audit.json
```
The analysis includes structural counts and review flags, not a reconciled financial balance. Staging is intentionally non-posting. Upload private copies only in the authenticated application.

## Outstanding before production
- Verify MongoDB transaction/retry behavior, unique indexes, access restrictions and backups on an actual Atlas test cluster. No live Atlas credentials were provided.
- Replace the initial small-property data access strategy (full-state reads under a serialised writer) with paginated, indexed query/repository services and targeted transactional mutations before high-volume use; chunk large import rows into their own collection to prevent document size limits.
- Implement configurable users/roles management, MFA, account recovery, granular department-level permissions, approval policy, CSRF/security review, production rate limits and appropriate audit retention.
- Implement line-item POs, purchase requests, supplier invoices/payments, GRN and partial receipts, inventory movement ledger, valuation, issue/return/batch and expiry management. Current stock counts and PO/fuel records are not financially or physically reconciled on receipt.
- Add monthly closing/reopen, balanced general journal/accounts, formal approval and idempotency tokens for requests, and proper period reconciliation. Existing draft/post/reversal protections are an initial cash ledger, not full accounting controls.
- Build reviewed historical migration mapping, row classification, transfer matching, normalisation, exceptions, batch commit/reversal and month-end sign-off. No original balances or transactions are imported automatically.
- Add recipes, ingredient calculation, staff cost allocations, asset scheduling, true budget-vs-actual commitment tracking, notifications, attachment storage, purchase-order/PDF printing and richer reporting.
- Do not treat demo calculations or source estimates as actual financial results.

## Verification recorded in this environment
- TypeScript check: passed.
- Next.js production build: passed.
- Six domain tests: passed.
- API smoke: passed (draft/post, duplicate post rejection, posted-delete rejection, reversal, supplier CRUD, purchase order state transitions, real beverage workbook staging and duplicate-file rejection).
- Desktop/mobile Chromium smoke: passed (theme switching, draft/post/reversal, supplier create/delete, source workbook staging/review, mobile navigation). Light/dark/mobile screenshots were inspected.
- Live Atlas test: not performed; no database connection credentials were supplied.
