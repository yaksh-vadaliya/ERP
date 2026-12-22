# Small Business ERP (MVP) — Screen Wireframes

**Milestone:** M0 (Discovery & Design)  
**Design Principles:** Responsive layout (desktop sidebar + mobile drawer), clean high-contrast financial tables, keyboard-navigable forms, permission-aware navigation.

---

## 1. App Shell & Navigation

```text
+-----------------------------------------------------------------------------+
| [≡]  Small Business ERP        [ + Quick New v ]   [ Alerts (4) ]  [User v] |
+-----------------+-----------------------------------------------------------+
| Dashboard       |  Page Title & Breadcrumbs                 [Primary CTA]   |
| Customers       |  -------------------------------------------------------  |
| Suppliers       |                                                           |
| Products        |  Filters / Search Bar                                     |
| Inventory       |                                                           |
| Purchases       |  Main Content Area (KPI Cards / Data Table / Form)        |
| Sales & Invoices|                                                           |
| Payments        |                                                           |
| Expenses        |                                                           |
| Reports         |                                                           |
| Settings (Admin)|                                                           |
+-----------------+-----------------------------------------------------------+
```

---

## 2. Sign-In & Password Reset

```text
+------------------------------------------+
|            Small Business ERP            |
|          Sign in to your account         |
|                                          |
|  Email:    [___________________________] |
|  Password: [___________________________] |
|                                          |
|  [ Sign In ]            Forgot password? |
+------------------------------------------+
```

---

## 3. Dashboard (`/` — `dashboard:view`)

```text
Dashboard   Date Range: [ This Month v ] [From] [To]    Quick: [+Sale] [+Purchase] [+Expense]
+--------------------+ +--------------------+ +--------------------+ +--------------------+
| Total Sales        | | Receivables        | | Payables           | | Stock Alerts       |
| ₹ 2,45,800.00      | | ₹ 42,150.00        | | ₹ 18,400.00        | | 4 Low / 1 Out      |
+--------------------+ +--------------------+ +--------------------+ +--------------------+

+----------------------------------------+ +----------------------------------------------+
| Low-Stock & Out-of-Stock Alerts        | | Recent Transactions                          |
|----------------------------------------| |----------------------------------------------|
| SKU-104 | Widget A | Qty: 0 (Min 5)    | | INV-2026-0042 | Acme Traders   | ₹ 14,500   |
|                      [ Create PO ]     | | RCP-2026-0019 | Acme Traders   | ₹ 10,000   |
| SKU-209 | Bolt M8  | Qty: 3 (Min 10)   | | GRN-2026-0011 | Metro Supplies | ₹ 22,000   |
|                      [ Create PO ]     | | EXP-2026-0008 | Office Rent    | ₹ 15,000   |
+----------------------------------------+ +----------------------------------------------+
```

---

## 4. Customers & Suppliers List + Party Ledger

```text
Customers                                                      [ + New Customer ]
Search: [ Name / Phone / GSTIN... ]   Status: [ Active v ]
+-------------------------------------------------------------------------------+
| Code    | Name           | Phone      | GSTIN           | Balance    | Action |
| CUS-001 | Acme Traders   | 9876543210 | 27AAAAA0000A1Z5 | ₹ 14,500   | View   |
+-------------------------------------------------------------------------------+

[Party Detail Drawer / Page: Acme Traders]
Opening Balance: ₹ 5,000.00  |  Billed: ₹ 39,500.00  |  Paid: ₹ 30,000.00  |  Due: ₹ 14,500.00
Tabs: [ Ledger Timeline ]  [ Invoices (4) ]  [ Receipts (3) ]  [ Profile / Edit ]
```

---

## 5. Products, Stock On Hand & Movement History

```text
Products & Inventory                       [ + Adjust Stock ]  [ + New Product ]
Tabs: [ All Products ]  [ Low Stock (4) ]  [ Out of Stock (1) ]  [ Movement History ]
+----------------------------------------------------------------------------------+
| SKU     | Product  | Category | Cost  | Price | Stock | Min | Status   | Actions |
| SKU-104 | Widget A | Hardware | ₹ 120 | ₹ 180 | 0 pcs | 5   | OUT      | Edit    |
| SKU-209 | Bolt M8  | Fastener | ₹ 15  | ₹ 25  | 3 pcs | 10  | LOW      | Adjust  |
+----------------------------------------------------------------------------------+
```

---

## 6. Purchase Order & Goods Receiving

```text
Purchase Order: PO-2026-0014   Status: [ ORDERED ]         [ Receive Goods ] [ Cancel ]
Supplier: [ Metro Supplies v ]   Order Date: [ 2026-12-16 ]
+----------------------------------------------------------------------------------+
| Product       | Ordered | Received | Remaining | Unit Cost | Tax % | Line Total  |
| SKU-104       | 50      | 20       | 30        | ₹ 120.00  | 18%   | ₹ 7,080.00  |
+----------------------------------------------------------------------------------+

[Goods Receipt Modal / Page]
Supplier Invoice Ref: [ MS-8821 ]   Receipt Date: [ 2026-12-16 ]
SKU-104: Receive Now [ 30 ] (Max 30)  -->  [ Confirm Receipt & Update Stock ]
```

---

## 7. Sales & GST Invoice Builder

```text
Sales Invoice: DRAFT  (Number assigned on Finalize)    [ Save Draft ] [ Finalize Invoice ]
Customer: [ Acme Traders (27-MH) v ]   Tax Mode: [ Intra-State (CGST + SGST) ]
Invoice Date: [ 2026-12-16 ]           Due Date: [ 2026-12-31 ]
+------------------------------------------------------------------------------------+
| Product (Avail)     | Qty | Unit Price | Disc   | GST % | CGST  | SGST  | Total    |
| Widget A (25 pcs) v | 10  | ₹ 180.00   | ₹ 0.00 | 18%   | ₹ 162 | ₹ 162 | ₹ 2,124  |
+------------------------------------------------------------------------------------+
[ + Add Line ]
                                            Subtotal:      ₹ 1,800.00
                                            CGST (9%):       ₹ 162.00
                                            SGST (9%):       ₹ 162.00
                                            Round Off:         ₹ 0.00
                                            Grand Total:   ₹ 2,124.00

(After Finalize: [ Download PDF ] [ Record Payment ] [ Issue Credit Note ] [ Cancel ])
```

---

## 8. Payments & Allocation + Expenses + Reports

```text
Record Customer Receipt                                       [ Post Receipt ]
Customer: [ Acme Traders v ]  Date: [ 2026-12-16 ]  Amount: [ 10000.00 ]
Method:   [ UPI v ]           Reference: [ UTR99182736 ]
Allocate to Open Invoices:
[x] INV-2026-0042  Due: ₹ 14,500.00   Allocate: [ 10000.00 ]   Remaining: ₹ 4,500.00
```

```text
Reports                                                       [ Export CSV ]
Tabs: [ Sales ] [ Purchases ] [ Inventory ] [ Receivables / Payables ] [ Expenses ]
Filters: [ From Date ] [ To Date ] [ Party / Category / Status v ]
```
