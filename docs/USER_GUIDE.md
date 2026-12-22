# Small Business ERP — User Handover Guide

## 1. Signing In & Roles
- Open the app and sign in with your email and password.
- Use **Forgot password?** on the sign-in screen to request a reset token if needed.
- **Administrator** accounts can manage Users & Roles (`/users`), Business Settings (`/settings`), and view Audit Logs (`/audit-logs`).
- **Staff** accounts only see and access modules allowed by their assigned role permissions.

## 2. Initial Configuration (`/settings`)
1. **Business Profile & Logo**: Set your business name, legal name, GSTIN, **Business State** (used to determine Intra-State CGST+SGST vs Inter-State IGST), address, invoice footer, default reorder level, rupee round-off rule, and optional PNG/JPEG/WebP logo.
2. **Numbering**: Customize prefixes and starting numbers for Invoices, POs, Goods Receipts, Credit Notes, Receipts, Payments, Expenses, Customers, and Suppliers.
3. **Masters**: Maintain GST tax slabs, payment methods, product categories, units of measure, and expense categories.

## 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`)
- Create, search, edit, and archive customers or suppliers. Archiving hides inactive records from active lists without deleting transaction history.
- Click any customer or supplier name to inspect their **Profile & Transaction Ledger** (opening balance, billed, settled/credited, running balance, and outstanding balance).

## 4. Products & Inventory (`/products`, `/inventory`)
- Maintain SKUs, HSN codes, purchase cost, selling price, GST tax rate, and minimum reorder threshold.
- **Low-Stock Alerts**: Products at or below their reorder level (`LOW_STOCK`) or at zero (`OUT_OF_STOCK`) appear in Dashboard alerts and `/inventory`. Click **Create PO** directly from any alert.
- **Manual Adjustments**: Authorized users can post `OPENING_STOCK`, `MANUAL_ADJUSTMENT`, `CORRECTION`, or `SALES_RETURN` entries with a mandatory reason. Negative stock is blocked automatically.

## 5. Purchases & Receiving (`/purchases`)
1. Create a Purchase Order (`DRAFT` or `ORDERED`).
2. When stock arrives, click **Receive Goods** on an `ORDERED` or `PARTIALLY_RECEIVED` PO, enter the received quantities and supplier invoice reference, and confirm. Stock increases only by confirmed received quantities.

## 6. Sales, GST Invoicing & Credit Notes (`/sales`)
1. Create a `DRAFT` invoice. GST splits automatically into **CGST + SGST** (same state or unspecified) or **IGST** (different states).
2. Click **Finalize Invoice** to assign a sequential invoice number and atomically deduct stock. If any item has insufficient stock, the entire finalization is blocked safely.
3. Download the server-rendered **PDF** from the invoice list or detail view.
4. Finalized invoices cannot be silently edited—use **Issue Credit Note** (with optional restock) or **Cancel** (for unpaid invoices).

## 7. Payments, Expenses & Reports (`/payments`, `/expenses`, `/reports`)
- Record **Customer Receipts** and **Supplier Payments**, optionally allocating them across open invoices or goods receipts. Mistakes are corrected via **Reverse** (never deleted).
- Track **Expenses** as `DRAFT` or `POSTED` by category and payment method.
- Use `/reports` to view Sales, Purchases, Inventory, Receivables, Payables, and Expense reports and export any table via **Export CSV**.
