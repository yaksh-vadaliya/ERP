# Khatavo — User Guide

## 1. Signing In & Roles
- Open the app and sign in with your email and password.
- Or click **Continue with Google**, if your administrator has turned it on. It works only for an email address that is already listed under Users & Roles.
- **Forgot password?** emails you a 6-digit code. Type it in with your new password within 10 minutes. After 5 wrong tries, ask for a new code. If codes are not available, ask an administrator to use **Reset Password** under Users & Roles.
- After 10 wrong passwords, sign-in for that account is paused for 15 minutes from your address.
- **Super Admin** accounts can do everything. Other administrators cannot change or deactivate them.
- **Administrator** accounts can manage Users & Roles (`/users`), Business Settings (`/settings`), and view Audit Logs (`/audit-logs`).
- **Staff** accounts only see and access modules allowed by their assigned role permissions.

### Giving someone access
1. Open **Users & Roles** and click **+ New User**.
2. Enter their name, email (the exact Google address if they will use Google), a password and a role.
3. To change someone's role later, use the dropdown beside their name. To remove access, click **Deactivate**.
4. To change what a role can do, open **Roles & Permissions**. Use **+ New Role** for a new kind of role, such as Accountant.

## 2. Initial Configuration (`/settings`)
1. **Business Profile & Logo**: Set your business name, legal name, GSTIN, **Business State** (used to determine Intra-State CGST+SGST vs Inter-State IGST), address, invoice footer, default reorder level, rupee round-off rule, and optional PNG/JPEG/WebP logo. The currency (INR) and timezone (Asia/Kolkata) are fixed.
2. **Numbering**: Customize prefixes and starting numbers for Invoices, POs, Goods Receipts, Credit Notes, Receipts, Payments, Expenses, Customers, and Suppliers.
3. **Masters**: Maintain GST tax slabs, payment methods, product categories, units of measure, and expense categories.

## 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`)
- Create, search, edit, and archive customers or suppliers. Archiving hides inactive records from active lists without deleting transaction history.
- Click any customer or supplier name to inspect their **Profile & Transaction Ledger** (opening balance, billed, settled/credited, running balance, outstanding balance, contact details, address and notes).

## 4. Products & Inventory (`/products`, `/inventory`)
- Maintain SKUs, HSN codes, purchase cost, selling price, GST tax rate, and minimum reorder threshold.
- **Low-Stock Alerts**: Products at or below their reorder level (`LOW_STOCK`) or at zero (`OUT_OF_STOCK`) appear in Dashboard alerts and `/inventory`. Click **Create PO** directly from any alert.
- **Manual Adjustments**: Authorized users can post `OPENING_STOCK`, `MANUAL_ADJUSTMENT`, `CORRECTION`, or `SALES_RETURN` entries with a mandatory reason. Negative stock is blocked automatically.

## Finding records in long lists
- Use the search box, status and date filters above a list to narrow it down.
- Click a column heading with arrows (such as **Name**, **Date** or **Total**) to sort by it. Click again to reverse the order, and a third time to go back to the normal order.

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
- Use `/reports` to view Sales, Purchases, Inventory, Receivables, Payables, and Expense reports and export any table via **Export CSV**. Sales can be filtered by date and invoice status, purchases by date and supplier, and expenses by date and category. The export uses the same filters.
- On `/payments` and under **Goods Receipts**, choose a customer or supplier to see only their records. Payments, invoices and purchase orders each have a **Notes** box; invoice notes are printed on the PDF.

## 8. Help, Appearance & Your Session
- **Ask assistant** (bottom right) answers how-to questions and looks up figures such as today's sales or low stock.
- The sun/moon button switches between light and dark mode.
- You are signed out automatically after 12 hours. Click **Sign out** on a shared computer.

## 9. Common Messages
| Message | What to do |
| --- | --- |
| "... is not a user here yet" | Ask an administrator to add your Google address under Users & Roles |
| "Too many attempts" | Wait 15 minutes, or ask an administrator to reset your password |
| "Insufficient stock" | Receive the goods or correct the stock, then finalize the invoice again |
| "Cannot reach the database right now" | Try again in a minute. If it continues, tell your administrator |
