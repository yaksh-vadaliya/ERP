# Milestone M8 — Test & Technical Acceptance Report

**Project:** Small Business ERP (MVP)  
**Version:** the single-business version, git tag `client-mvp-v1`  
**Last verified:** 24 December 2026, on MongoDB Atlas  
**Verified Against:** Technical Scope v1.1 (Section 12) & Milestone Sheet v1.2

## Technical Acceptance Checklist Status

| Checklist Item | Verification | Status |
| --- | --- | --- |
| Users can authenticate and are restricted to assigned permissions | `auth-rbac.test.ts` + `m8-security-performance.test.ts` (401 unauthenticated, 403 Staff boundary across Admin/Settings/CSV endpoints, session expiry, password reset) | Verified |
| Master records can be created, updated, searched, and archived without breaking history | `m2-masters-parties-products.test.ts` (Customers, Suppliers, Products, TaxRates, Categories, Units, PaymentMethods) | Verified |
| Sales finalization correctly posts invoice totals and deducts stock exactly once | `m3-to-m7-workflows.test.ts` + `money.test.ts` (atomic transaction, `INSUFFICIENT_STOCK` rollback, `Idempotency-Key` replay guard) | Verified |
| Purchase receipt correctly increases stock for received quantities | `m3-to-m7-workflows.test.ts` (partial receiving `PARTIALLY_RECEIVED`, stock increment, `OVER_RECEIPT` guard) | Verified |
| Low-stock/out-of-stock status is correct at threshold boundaries and after stock movements | `m3-to-m7-workflows.test.ts` (`<= reorderLevel` -> `LOW_STOCK`, `<= 0` -> `OUT_OF_STOCK`, negative stock blocked) | Verified |
| Partial/full receipts and supplier payments update allocated and outstanding amounts correctly | `m3-to-m7-workflows.test.ts` (receipt allocation, customer ledger running/outstanding balance, receipt reversal, supplier payment) | Verified |
| Invoice PDF and agreed reports match persisted transaction values | `m3-to-m7-workflows.test.ts` (PDF stream `application/pdf`, Dashboard KPIs, 5 report endpoints + CSV export) | Verified |
| Common list/detail/save actions respond within 2 seconds | `m8-security-performance.test.ts` (all 13 list/report/dashboard endpoints verified `< 2000ms`) | Verified |
| Report filters by invoice status, supplier and expense category; notes on invoices and payments; overdue invoices | `scope-filters.test.ts` | Verified |
| Low-stock boundaries, and the date in India around midnight | `businessRules.test.ts` | Verified |
| Browser end-to-end UI flows & Staff RBAC UI restrictions | `tests/e2e/erp-flows.spec.ts` (Playwright Chromium: Staff RBAC nav/route block + logout, Admin customer/product creation, inventory adjustment, draft -> finalize invoice, receipt posting, and inventory report) | Verified |
| Lists can be searched, filtered, sorted and paged | `scope-gaps.test.ts` (sorting both ways, status and date filters, unknown sort fields ignored) | Verified |
| Password reset codes are emailed, work once, expire, stop after 5 wrong tries and reveal nothing about unknown addresses | `scope-gaps.test.ts`, with a stand-in mail server | Verified, and received at a real Gmail address |
| Repeated wrong passwords are blocked | `scope-gaps.test.ts` (10 failures per account and address, then a 15-minute pause) | Verified |
| Google sign-in admits only existing, active users | `google-sign-in.test.ts` (forged, expired, unverified and wrong-project tokens rejected) | Verified |
| Administrators cannot change a Super Admin, and nobody can grant a role above their own | `super-admin.test.ts` | Verified |
| Totals stay exact, and simultaneous changes are not lost, on MongoDB | `mongodb.test.ts`, `posting-integrity.test.ts` | Verified |
| Backup and restore | Live database backed up (248 records) and restored into a separate database; every restored record identical. Damaged files and accidental overwrites are refused | Verified on Atlas; repeat after going live |
| Damaged input never causes a server error, on any endpoint | `robustness.test.ts` (over 3,000 requests: wrong types, missing fields, huge values, unknown ids, odd searches) | Verified |
| Business edge cases | `edge-cases.test.ts` (10 people selling 5 items, part payments, reversals, credit notes, double cancellation, part deliveries, archived records, numbering changes, instant role changes) and a final check that every balance equals its transactions | Verified |
| Invoice PDF with long names, several pages, Hindi, Gujarati and the rupee sign | `pdf.test.ts` | Verified |

## Coverage by Scope Section

| Section | Status | Notes |
| --- | --- | --- |
| 2. Roles and access | Complete | Checked in the screens and in the API. Sessions expire; resets use an emailed code |
| 3.1 Dashboard | Complete | |
| 3.2 Customers | Complete | |
| 3.3 Products and inventory | Complete | Negative stock is always blocked, as decided in discovery |
| 3.4 Sales and invoicing | Complete | Issued invoices change only through a credit note or cancellation |
| 3.5 Suppliers | Complete | |
| 3.6 Purchases and receiving | Complete | |
| 3.7 Payments and ledgers | Complete | |
| 3.8 Expenses | Complete | The optional attachment is not included, because file storage was not approved |
| 3.9 Reports and exports | Complete | Every report exports to CSV with its filters |
| 3.10 Settings | Complete | Currency and timezone are fixed to INR and Asia/Kolkata |
| 4. Low-stock alerts | Complete | Includes the optional purchase order from an alert |
| 5. Business rules | Complete | |
| 6. Architecture | Complete, except staging | MongoDB is used through Prisma, an equivalent schema layer. There is one live environment and no separate staging site |
| 7. Data entities | Complete | |
| 8. Non-functional | Complete | HTTPS through Vercel, health check at `/api/v1/health`. Backups are run by hand |
| 9. Testing | Automated tests complete | Acceptance testing by users and approved GST examples are open, see below |
| 10. Deliverables | Complete | |
| 11. Exclusions | Respected | The help assistant answers from fixed rules and uses no AI service |

## Still Open Before Handover

These need people from the business and cannot be finished in code.

| Item | Scope section | Needed |
| --- | --- | --- |
| User acceptance testing | 9 | Real users working through agreed scenarios |
| GST totals checked against approved examples | 9 | Sample invoices from the business |
| Separate staging site, if the client wants one | 6 | A decision; section 10 asks for one environment, which is live |
| Training session and sign-off | 12 | Client meeting |
