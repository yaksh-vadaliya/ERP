# Small Business ERP (MVP) — Requirements & Workflow Specification

**Milestone:** M0 (Discovery & Design)  
**Based on:** Technical Scope of Work v1.1 & Milestone Sheet v1.2  
**Status:** Draft for Sign-off

---

## 1. Confirmed Scope & Discovery Decisions

| Area | Decision |
| --- | --- |
| **Tech Stack** | Monorepo (`apps/web`, `apps/api`, `packages/shared`); **Frontend:** Astro + React (TypeScript) + Tailwind CSS; **Backend:** Node.js + Express + TypeScript; **Database:** MongoDB + Prisma (MongoDB Atlas, or Docker Compose for local dev); **Auth:** HTTP-only secure cookie sessions + Argon2 password hashing; **Testing:** Vitest, Supertest, Playwright |
| **Business Scope** | Single business entity, single inventory location, single currency (**INR `₹`**, locale `en-IN`, timezone `Asia/Kolkata`) |
| **Tax / GST Rules** | Per-item configurable GST tax rate. **Intra-state** (Business state == Party state, or party state unspecified) splits tax evenly into **CGST + SGST**. **Inter-state** (Business state != Party state) applies **IGST**. Tax-exclusive unit pricing with line-level discount. |
| **Rounding Rules** | Monetary storage in `DECIMAL(12, 2)` and quantities in `DECIMAL(12, 3)`. Intermediate line calculations use exact decimal arithmetic (`decimal.js`) rounded half-up to 2 decimal places per line; optional invoice grand-total round-off field (nearest rupee or exact 2 decimals, configurable in Business Settings). |
| **Purchasing Workflow** | Full Purchase Order lifecycle (`DRAFT` → `ORDERED` → `PARTIALLY_RECEIVED` → `RECEIVED`, or `CANCELLED`) plus **Goods Receipts** (partial/full receiving) and **Quick PO** action directly from Low-Stock Alerts. |
| **Sales, Credit & Balances** | Credit sales enabled (`ISSUED` / `PARTIALLY_PAID` / `PAID` / `OVERDUE`). Customers and Suppliers support an optional **Opening Balance** (receivable/payable) factored into ledger balances. |
| **Invoice Adjustments** | Finalized invoices cannot be silently edited or deleted. Adjustments/returns use **Credit Notes** (linked to an invoice, optionally restocking returned items) or invoice **Cancellation** (reversing stock and receivable impact with audit trail). |
| **Negative Stock Policy** | **Strictly blocked** at both UI validation and database transaction level (`currentStock - qty >= 0`). |
| **Notifications** | In-app low-stock alerts & dashboard badges only (Email/WhatsApp excluded in MVP, except password reset token flow). |

---

## 2. User Roles & Access Control (RBAC)

- **Administrator**: Full unrestricted access to all modules, Business Settings, User & Role management, Master Data, Transactions, Reports, and Audit History.
- **Staff**: Access controlled by assigned granular permissions enforced on **both** UI routes/controls and `/api/v1` backend middleware.

### Permission Keys
| Module | Permission Keys |
| --- | --- |
| **Dashboard** | `dashboard:view` |
| **Customers** | `customers:view`, `customers:manage` (create/edit/archive) |
| **Suppliers** | `suppliers:view`, `suppliers:manage` |
| **Products & Inventory** | `products:view`, `products:manage`, `inventory:adjust` |
| **Purchases & Receiving** | `purchases:view`, `purchases:manage`, `purchases:receive`, `purchases:cancel` |
| **Sales & Invoicing** | `sales:view`, `sales:manage`, `sales:finalize`, `sales:cancel`, `sales:credit_note` |
| **Payments & Ledgers** | `payments:view`, `payments:manage`, `payments:reverse` |
| **Expenses** | `expenses:view`, `expenses:manage`, `expenses:post` |
| **Reports & Exports** | `reports:view`, `reports:export` |
| **Settings & Audit** | `settings:manage`, `users:manage`, `audit:view` |

Every mutating action records `actorUserId`, timestamp, IP/request metadata, entity type, entity ID, and before/after summary in `AuditEvent`.

---

## 3. Core Business Workflows

### 3.1 Inventory & Low-Stock Alerts
1. Stock quantity on `Product.currentStock` is the cached balance derived from immutable `StockMovement` rows.
2. **Stock Increase** occurs atomically on:
   - Confirmed `GoodsReceipt` (`PURCHASE_RECEIPT`)
   - Sales return via `CreditNote` with restock flag (`SALES_RETURN`)
   - Positive `MANUAL_ADJUSTMENT` / `CORRECTION` / `OPENING_STOCK` (with mandatory reason)
3. **Stock Decrease** occurs atomically on:
   - `SalesInvoice` finalization (`SALES_ISSUE`) — fails atomically if `currentStock < line.quantity`
   - Negative `MANUAL_ADJUSTMENT` / `CORRECTION` (with mandatory reason) — fails if `currentStock < abs(qty)`
   - Cancelled invoice reversal uses `SALES_RETURN` or `CORRECTION` only if allowed prior to delivery; finalized invoice cancellation creates a reversal movement.
4. **Alert Classification** (recalculated after every committed movement):
   - `OUT_OF_STOCK`: `currentStock <= 0`
   - `LOW_STOCK`: `0 < currentStock <= reorderLevel` (default `reorderLevel = 5`)
   - `IN_STOCK`: `currentStock > reorderLevel`

### 3.2 Purchasing & Goods Receiving
1. Create PO in `DRAFT` linked to an active `Supplier` with item lines (`productId`, `orderedQty`, `unitCost`, `discount`, `taxRate`).
2. Confirm/Issue PO → status becomes `ORDERED`.
3. Record `GoodsReceipt` (partial or full) against an `ORDERED` or `PARTIALLY_RECEIVED` PO:
   - Capture `receivedQty` per line (cannot exceed remaining `orderedQty - receivedQty`), supplier invoice/challan ref, and receipt date.
   - Upon **Confirm Receipt** (atomic DB transaction):
     - Insert `StockMovement` (`PURCHASE_RECEIPT`) and increment `Product.currentStock`.
     - Update `PurchaseOrderLine.receivedQty`.
     - Transition PO to `PARTIALLY_RECEIVED` or `RECEIVED`.
     - Update supplier payable due amount based on confirmed receipt value.
4. `DRAFT` or `ORDERED` (with zero received quantity) POs may be transitioned to `CANCELLED`.

### 3.3 Sales, GST Calculation & Invoicing
1. Create `SalesInvoice` in `DRAFT` for an active `Customer`.
2. **Line Calculation** (exact decimal):
   - `grossAmount = quantity * unitPrice`
   - `discountAmount` (fixed or %) applied before tax → `taxableAmount = grossAmount - discountAmount`
   - `taxAmount = taxableAmount * (taxRate / 100)`
   - If intra-state (`business.stateCode == customer.stateCode` or customer state unset): `cgstAmount = taxAmount / 2`, `sgstAmount = taxAmount / 2`, `igstAmount = 0`.
   - If inter-state: `cgstAmount = 0`, `sgstAmount = 0`, `igstAmount = taxAmount`.
   - `lineTotal = taxableAmount + taxAmount`
3. **Finalization (`POST /sales-invoices/:id/finalize`)**:
   - Protected by `Idempotency-Key` header.
   - Runs inside `prisma.$transaction`:
     - Locks product rows / validates `currentStock >= qty` for every line.
     - Assigns sequential invoice number from `NumberSequence` (e.g., `INV-2026-0001`).
     - Deducts `Product.currentStock` and creates `StockMovement` (`SALES_ISSUE`) for each line.
     - Sets status to `ISSUED` (or `PAID` if advance/full payment already allocated; `OVERDUE` is computed dynamically or via status job when `dueDate < today && balanceDue > 0`).
4. **PDF Generation**: Server-side PDF rendered from persisted finalized invoice snapshot (business header/logo/GSTIN, customer GSTIN/address, HSN/SKU, CGST/SGST/IGST breakdown, totals, terms/footer).
5. **Cancellation & Credit Notes**:
   - Finalized invoices cannot be edited/deleted.
   - **Credit Note**: Issued against a finalized invoice for partial/full return or price adjustment; generates sequential `CN-...` number, reduces customer receivable, and optionally restores stock (`SALES_RETURN`).
   - **Cancellation**: Marks `ISSUED` invoice (with zero payments or after payment reversal) as `CANCELLED` with mandatory reason and reverses stock movements.

### 3.4 Payments, Allocations & Party Ledgers
- **Customer Receipts** & **Supplier Payments** capture `date`, `amount`, `paymentMethod`, `reference`, `notes`, and optional allocations to one or more open invoices / purchase receipts.
- Partial and full allocations update `paidAmount` and transition invoice status (`ISSUED` ↔ `PARTIALLY_PAID` ↔ `PAID`).
- **Outstanding Balance Formula**:
  - **Customer Receivable** = `openingBalance` + sum(`ISSUED`/`PARTIALLY_PAID`/`OVERDUE` invoice grand totals) - sum(active `CreditNote` totals) - sum(active `CustomerReceipt` amounts).
  - **Supplier Payable** = `openingBalance` + sum(confirmed `GoodsReceipt` payable totals) - sum(active `SupplierPayment` amounts).
- **Reversals**: Posted payments are immutable; mistakes are corrected by creating a linked `REVERSAL` entry (`status = REVERSED`, reversing allocations and recalculating invoice/bill statuses) with full audit log.

### 3.5 Expenses
- Lifecycle: `DRAFT` → `POSTED` (and `CANCELLED`/`REVERSED` with reason if needed).
- Tracks `expenseDate`, `expenseCategoryId`, `amount`, `paymentMethodId`, `reference`, `description`, and optional attachment metadata.

### 3.6 Reports & CSV Exports
1. **Sales Report** (filter by date range, customer, invoice status)
2. **Purchase Report** (filter by date range, supplier, PO/receipt status)
3. **Inventory Report** (stock on hand, valuation at purchase cost, low-stock & out-of-stock filter)
4. **Customer Receivables & Supplier Payables Report** (aging / outstanding balance summary)
5. **Expense Summary** (grouped by date range & expense category)
- All 5 reports support one-click **CSV export** matching on-screen totals.

---

## 4. Technical Safeguards & Non-Functional Targets

- **Idempotency**: Mutating financial/stock endpoints (`finalize`, `confirm-receipt`, `payments`, `credit-notes`, `adjustments`) accept an `Idempotency-Key` (stored in `IdempotencyRecord`) so network retries never double-post stock or balances.
- **Soft Archive**: Customers, Suppliers, Products, Categories, Units, and Expense Categories use `isArchived` instead of hard deletion when referenced by historical transactions.
- **Performance**: List endpoints use server-side pagination, search, sorting, and indexed queries targeting `< 2s` response time.
- **Security**: Argon2id password hashes, HTTP-only `SameSite=Lax` session cookies, Helmet headers, Zod request validation, parameterized Prisma queries, and server-side RBAC checks.

---

## 5. Explicit Exclusions (Out of Scope for MVP)
Payroll, HRMS, attendance, manufacturing/BOM, double-entry general ledger/chart of accounts, multi-warehouse, batch/serial/expiry tracking, native mobile apps, offline-first sync, payment gateways/bank feeds, barcode/POS hardware, e-commerce, GST portal filing/e-invoice IRP/e-way bill, automated WhatsApp/SMS/email alerts, custom BI/AI features, multi-company consolidation, and unmapped historical data migration.
