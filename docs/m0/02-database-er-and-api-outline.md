# Small Business ERP (MVP) — Database ER Diagram & REST API Outline

**Milestone:** M0 (Discovery & Design)  
**Database:** MongoDB + Prisma ORM

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ AuditEvent : performs
    Role ||--o{ User : assigned_to
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : included_in

    BusinessSettings ||--o{ TaxRate : configures
    BusinessSettings ||--o{ NumberSequence : configures

    Category ||--o{ Product : classifies
    UnitOfMeasure ||--o{ Product : measures
    TaxRate ||--o{ Product : defaults_for
    Product ||--o{ StockMovement : tracks

    Customer ||--o{ SalesInvoice : billed_to
    Customer ||--o{ CustomerReceipt : pays
    Customer ||--o{ CreditNote : credited_to
    SalesInvoice ||--|{ SalesInvoiceLine : contains
    Product ||--o{ SalesInvoiceLine : sold_in
    SalesInvoice ||--o{ CreditNote : adjusts
    CreditNote ||--|{ CreditNoteLine : contains
    SalesInvoice ||--o{ ReceiptAllocation : settled_by
    CustomerReceipt ||--o{ ReceiptAllocation : allocates

    Supplier ||--o{ PurchaseOrder : supplies
    Supplier ||--o{ GoodsReceipt : delivers
    Supplier ||--o{ SupplierPayment : paid_to
    PurchaseOrder ||--|{ PurchaseOrderLine : contains
    Product ||--o{ PurchaseOrderLine : ordered_in
    PurchaseOrder ||--o{ GoodsReceipt : fulfilled_by
    GoodsReceipt ||--|{ GoodsReceiptLine : receives
    GoodsReceipt ||--o{ PaymentAllocation : settled_by
    SupplierPayment ||--o{ PaymentAllocation : allocates

    ExpenseCategory ||--o{ Expense : categorizes
    PaymentMethod ||--o{ Expense : paid_via
    PaymentMethod ||--o{ CustomerReceipt : paid_via
    PaymentMethod ||--o{ SupplierPayment : paid_via
```

---

## 2. Core Data Schema Design (MongoDB / Prisma)

Each entity is a MongoDB collection. `DECIMAL(12,2)` and `DECIMAL(12,3)` below give a field's precision: the values are stored as whole numbers (hundredths or thousandths), so totals stay exact. `FK` marks a reference to another collection.

### 2.1 Auth, RBAC & Settings
- **`User`**: `id (uuid PK)`, `email (unique)`, `passwordHash`, `fullName`, `roleId (FK)`, `isActive`, `lastLoginAt`, `createdAt`, `updatedAt`
- **`Role`**: `id (uuid PK)`, `name (ADMIN | STAFF | custom)`, `description`, `isSystem`
- **`Permission`**: `id (uuid PK)`, `key (unique, e.g. 'sales:finalize')`, `module`, `description`
- **`RolePermission`**: `roleId`, `permissionId` (composite PK)
- **`Session`**: `id (uuid PK)`, `userId (FK)`, `tokenHash (unique)`, `expiresAt`, `createdAt`
- **`PasswordResetToken`**: `id (uuid PK)`, `userId (FK)`, `tokenHash (unique)`, `expiresAt`, `usedAt`
- **`BusinessSettings`**: `id`, `businessName`, `legalName`, `gstin`, `stateCode`, `address`, `phone`, `email`, `logoUrl`, `invoiceFooter`, `currencyCode ('INR')`, `timezone ('Asia/Kolkata')`, `defaultReorderLevel (5)`, `enableRoundOff (bool)`
- **`NumberSequence`**: `id`, `docType (INVOICE | PURCHASE_ORDER | GOODS_RECEIPT | CREDIT_NOTE | RECEIPT | PAYMENT | EXPENSE)`, `prefix`, `nextNumber`, `padding (4)`
- **`TaxRate`**: `id`, `name (e.g. 'GST 18%')`, `ratePercent DECIMAL(5,2)`, `isDefault`, `isArchived`
- **`PaymentMethod`**: `id`, `name (Cash, UPI, Bank Transfer, Cheque, Other)`, `isSystem`, `isArchived`
- **`AuditEvent`**: `id`, `actorUserId (FK nullable)`, `action`, `entityType`, `entityId`, `metadata (jsonb)`, `ipAddress`, `createdAt`
- **`IdempotencyRecord`**: `id`, `key (unique)`, `endpoint`, `userId`, `responseStatus`, `responseBody (jsonb)`, `createdAt`

### 2.2 Master Data & Inventory
- **`Customer`**: `id`, `code (unique)`, `name`, `contactPerson`, `phone`, `email`, `address`, `stateCode`, `gstin`, `notes`, `openingBalance DECIMAL(12,2)`, `isArchived`, `createdAt`, `updatedAt`
- **`Supplier`**: `id`, `code (unique)`, `name`, `contactPerson`, `phone`, `email`, `address`, `stateCode`, `gstin`, `notes`, `openingBalance DECIMAL(12,2)`, `isArchived`, `createdAt`, `updatedAt`
- **`Category`**: `id`, `name (unique)`, `isArchived`
- **`UnitOfMeasure`**: `id`, `name`, `symbol (unique)`, `isArchived`
- **`Product`**: `id`, `sku (unique)`, `name`, `categoryId (FK)`, `unitId (FK)`, `taxRateId (FK)`, `hsnCode`, `purchaseCost DECIMAL(12,2)`, `sellingPrice DECIMAL(12,2)`, `currentStock DECIMAL(12,3)`, `reorderLevel DECIMAL(12,3)`, `isActive`, `isArchived`, `createdAt`, `updatedAt`
- **`StockMovement`**: `id`, `productId (FK)`, `movementType (OPENING_STOCK | PURCHASE_RECEIPT | SALES_ISSUE | SALES_RETURN | MANUAL_ADJUSTMENT | CORRECTION)`, `quantityDelta DECIMAL(12,3)`, `balanceAfter DECIMAL(12,3)`, `referenceType`, `referenceId`, `reason`, `actorUserId (FK)`, `createdAt`

### 2.3 Purchasing
- **`PurchaseOrder`**: `id`, `poNumber (unique)`, `supplierId (FK)`, `orderDate`, `expectedDate`, `status (DRAFT | ORDERED | PARTIALLY_RECEIVED | RECEIVED | CANCELLED)`, `subtotal DECIMAL(12,2)`, `discountTotal DECIMAL(12,2)`, `taxTotal DECIMAL(12,2)`, `grandTotal DECIMAL(12,2)`, `notes`, `createdById (FK)`, `createdAt`, `updatedAt`
- **`PurchaseOrderLine`**: `id`, `purchaseOrderId (FK)`, `productId (FK)`, `orderedQty DECIMAL(12,3)`, `receivedQty DECIMAL(12,3)`, `unitCost DECIMAL(12,2)`, `discountAmount DECIMAL(12,2)`, `taxRatePercent DECIMAL(5,2)`, `taxAmount DECIMAL(12,2)`, `lineTotal DECIMAL(12,2)`
- **`GoodsReceipt`**: `id`, `receiptNumber (unique)`, `purchaseOrderId (FK nullable)`, `supplierId (FK)`, `receiptDate`, `supplierInvoiceRef`, `status (CONFIRMED | CANCELLED)`, `subtotal DECIMAL(12,2)`, `taxTotal DECIMAL(12,2)`, `grandTotal DECIMAL(12,2)`, `paidAmount DECIMAL(12,2)`, `notes`, `receivedById (FK)`, `createdAt`
- **`GoodsReceiptLine`**: `id`, `goodsReceiptId (FK)`, `purchaseOrderLineId (FK nullable)`, `productId (FK)`, `receivedQty DECIMAL(12,3)`, `unitCost DECIMAL(12,2)`, `taxRatePercent DECIMAL(5,2)`, `taxAmount DECIMAL(12,2)`, `lineTotal DECIMAL(12,2)`

### 2.4 Sales & Credit Notes
- **`SalesInvoice`**: `id`, `invoiceNumber (unique, nullable while DRAFT)`, `customerId (FK)`, `invoiceDate`, `dueDate`, `status (DRAFT | ISSUED | PARTIALLY_PAID | PAID | CANCELLED)`, `isInterState (bool)`, `subtotal DECIMAL(12,2)`, `discountTotal DECIMAL(12,2)`, `cgstTotal DECIMAL(12,2)`, `sgstTotal DECIMAL(12,2)`, `igstTotal DECIMAL(12,2)`, `roundOff DECIMAL(12,2)`, `grandTotal DECIMAL(12,2)`, `paidAmount DECIMAL(12,2)`, `creditedAmount DECIMAL(12,2)`, `notes`, `createdById (FK)`, `finalizedById (FK)`, `finalizedAt`, `cancelledReason`, `createdAt`, `updatedAt`
- **`SalesInvoiceLine`**: `id`, `invoiceId (FK)`, `productId (FK)`, `description`, `quantity DECIMAL(12,3)`, `unitPrice DECIMAL(12,2)`, `discountAmount DECIMAL(12,2)`, `taxRatePercent DECIMAL(5,2)`, `cgstAmount DECIMAL(12,2)`, `sgstAmount DECIMAL(12,2)`, `igstAmount DECIMAL(12,2)`, `lineTotal DECIMAL(12,2)`
- **`CreditNote`**: `id`, `creditNoteNumber (unique)`, `salesInvoiceId (FK)`, `customerId (FK)`, `issueDate`, `reason`, `restockItems (bool)`, `subtotal DECIMAL(12,2)`, `cgstTotal DECIMAL(12,2)`, `sgstTotal DECIMAL(12,2)`, `igstTotal DECIMAL(12,2)`, `grandTotal DECIMAL(12,2)`, `createdById (FK)`, `createdAt`
- **`CreditNoteLine`**: `id`, `creditNoteId (FK)`, `invoiceLineId (FK)`, `productId (FK)`, `quantity DECIMAL(12,3)`, `unitPrice DECIMAL(12,2)`, `taxRatePercent DECIMAL(5,2)`, `taxAmount DECIMAL(12,2)`, `lineTotal DECIMAL(12,2)`

### 2.5 Payments & Expenses
- **`CustomerReceipt`**: `id`, `receiptNumber (unique)`, `customerId (FK)`, `receiptDate`, `amount DECIMAL(12,2)`, `paymentMethodId (FK)`, `reference`, `notes`, `status (POSTED | REVERSED)`, `reversalOfId (FK nullable)`, `createdById (FK)`, `createdAt`
- **`ReceiptAllocation`**: `id`, `receiptId (FK)`, `invoiceId (FK)`, `allocatedAmount DECIMAL(12,2)`
- **`SupplierPayment`**: `id`, `paymentNumber (unique)`, `supplierId (FK)`, `paymentDate`, `amount DECIMAL(12,2)`, `paymentMethodId (FK)`, `reference`, `notes`, `status (POSTED | REVERSED)`, `reversalOfId (FK nullable)`, `createdById (FK)`, `createdAt`
- **`PaymentAllocation`**: `id`, `paymentId (FK)`, `goodsReceiptId (FK)`, `allocatedAmount DECIMAL(12,2)`
- **`ExpenseCategory`**: `id`, `name (unique)`, `isArchived`
- **`Expense`**: `id`, `expenseNumber (unique)`, `expenseDate`, `categoryId (FK)`, `amount DECIMAL(12,2)`, `paymentMethodId (FK)`, `reference`, `description`, `attachmentPath`, `status (DRAFT | POSTED | CANCELLED)`, `createdById (FK)`, `postedAt`, `createdAt`, `updatedAt`

### 2.6 Critical Indexes
- `Product`: `(sku)`, `(isArchived, isActive)`, `(currentStock, reorderLevel)`
- `StockMovement`: `(productId, createdAt DESC)`, `(referenceType, referenceId)`
- `SalesInvoice`: `(customerId, status)`, `(invoiceDate DESC)`, `(dueDate, status)`
- `PurchaseOrder`: `(supplierId, status)`, `(orderDate DESC)`
- `GoodsReceipt`: `(supplierId, receiptDate DESC)`
- `AuditEvent`: `(entityType, entityId)`, `(createdAt DESC)`

---

## 3. REST API Outline (`/api/v1`)

All endpoints return consistent JSON envelope:
- Success: `{ "data": ..., "meta"?: { "page", "limit", "total" } }`
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details"?: [...] } }`

### Auth & Access Control
- `POST /api/v1/auth/login` — verify email/password (Argon2), set HTTP-only session cookie
- `POST /api/v1/auth/logout` — revoke session, clear cookie
- `GET  /api/v1/auth/me` — current user profile + permission keys
- `POST /api/v1/auth/password-reset/request` — email a 6-digit reset code
- `POST /api/v1/auth/password-reset/confirm` — verify the code & update Argon2 password
- `GET/POST/PATCH /api/v1/users` — user CRUD & role assignment (`users:manage`)
- `GET/POST/PATCH /api/v1/roles` — role & permission matrix management (`users:manage`)
- `GET /api/v1/audit-logs` — paginated audit events with entity/user/date filters (`audit:view`)

### Settings & Masters
- `GET/PATCH /api/v1/settings/business` — business profile, GSTIN, stateCode, footer, rounding (`settings:manage`)
- `GET/PATCH /api/v1/settings/sequences` — prefix & next number config (`settings:manage`)
- `GET/POST/PATCH /api/v1/masters/tax-rates`
- `GET/POST/PATCH /api/v1/masters/payment-methods`
- `GET/POST/PATCH /api/v1/masters/categories`
- `GET/POST/PATCH /api/v1/masters/units`
- `GET/POST/PATCH /api/v1/masters/expense-categories`

### Customers & Suppliers
- `GET/POST /api/v1/customers` — paginated list (search, archived filter) & create
- `GET/PATCH /api/v1/customers/:id` — detail & update
- `POST /api/v1/customers/:id/archive` — toggle soft-archive
- `GET /api/v1/customers/:id/ledger` — invoices, credit notes, receipts, running & outstanding balance
- `GET/POST /api/v1/suppliers`
- `GET/PATCH /api/v1/suppliers/:id`
- `POST /api/v1/suppliers/:id/archive`
- `GET /api/v1/suppliers/:id/ledger` — POs, goods receipts, supplier payments, payable balance

### Products & Inventory
- `GET/POST /api/v1/products` — list with stock status filter (`ALL | IN_STOCK | LOW_STOCK | OUT_OF_STOCK`)
- `GET/PATCH /api/v1/products/:id`
- `POST /api/v1/products/:id/archive`
- `GET /api/v1/inventory/alerts` — active low-stock & out-of-stock products
- `GET /api/v1/inventory/movements` — paginated stock movement history (product, type, date range)
- `POST /api/v1/inventory/adjustments` — manual adjustment/return/correction with reason & `Idempotency-Key`

### Purchases & Receiving
- `GET/POST /api/v1/purchases/orders` — list & create PO (`DRAFT` or `ORDERED`)
- `GET/PATCH /api/v1/purchases/orders/:id`
- `POST /api/v1/purchases/orders/:id/order` — transition `DRAFT` → `ORDERED`
- `POST /api/v1/purchases/orders/:id/cancel` — cancel eligible PO
- `GET/POST /api/v1/purchases/receipts` — list & confirm `GoodsReceipt` (`Idempotency-Key` required)
- `GET /api/v1/purchases/receipts/:id`

### Sales, Invoicing & Credit Notes
- `GET/POST /api/v1/sales/invoices` — list & create `DRAFT` invoice
- `GET/PATCH /api/v1/sales/invoices/:id` — edit `DRAFT` only
- `POST /api/v1/sales/invoices/:id/finalize` — atomic stock deduction + sequential numbering (`Idempotency-Key`)
- `POST /api/v1/sales/invoices/:id/cancel` — cancel finalized invoice with reason & stock/balance reversal
- `GET /api/v1/sales/invoices/:id/pdf` — stream server-rendered PDF (`application/pdf`)
- `GET/POST /api/v1/sales/credit-notes` — list & issue Credit Note against finalized invoice (`Idempotency-Key`)

### Payments & Expenses
- `GET/POST /api/v1/payments/receipts` — list & post `CustomerReceipt` with invoice allocations (`Idempotency-Key`)
- `POST /api/v1/payments/receipts/:id/reverse` — reverse posted receipt with reason
- `GET/POST /api/v1/payments/supplier-payments` — list & post `SupplierPayment` with receipt allocations (`Idempotency-Key`)
- `POST /api/v1/payments/supplier-payments/:id/reverse` — reverse posted supplier payment
- `GET/POST /api/v1/expenses` — list & create expense
- `GET/PATCH /api/v1/expenses/:id` — edit `DRAFT` expense
- `POST /api/v1/expenses/:id/post` — post `DRAFT` expense (`Idempotency-Key`)

### Dashboard, Reports & Health
- `GET /api/v1/dashboard/summary` — sales totals, receivables, payables, stock counts, low-stock alerts, recent transactions (date range filter)
- `GET /api/v1/reports/sales` (`?format=json|csv`)
- `GET /api/v1/reports/purchases` (`?format=json|csv`)
- `GET /api/v1/reports/inventory` (`?format=json|csv`)
- `GET /api/v1/reports/balances` (`?type=receivables|payables&format=json|csv`)
- `GET /api/v1/reports/expenses` (`?format=json|csv`)
- `GET /api/v1/health` — DB connectivity & uptime check
