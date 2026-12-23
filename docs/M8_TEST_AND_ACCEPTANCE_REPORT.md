# Milestone M8 — Test & Technical Acceptance Report

**Project:** Small Business ERP (MVP)  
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
| Browser end-to-end UI flows & Staff RBAC UI restrictions | `tests/e2e/erp-flows.spec.ts` (Playwright Chromium: Staff RBAC nav/route block + logout, Admin customer/product creation, inventory adjustment, draft -> finalize invoice, receipt posting, and inventory report) | Verified |
| Lists can be searched, filtered, sorted and paged | `scope-gaps.test.ts` (sorting both ways, status and date filters, unknown sort fields ignored) | Verified |
| Password reset codes are emailed, work once, expire, stop after 5 wrong tries and reveal nothing about unknown addresses | `scope-gaps.test.ts`, with a stand-in mail server | Verified; needs a real email account in the settings |
| Repeated wrong passwords are blocked | `scope-gaps.test.ts` (10 failures per account and address, then a 15-minute pause) | Verified |
| Google sign-in admits only existing, active users | `google-sign-in.test.ts` (forged, expired, unverified and wrong-project tokens rejected) | Verified |
| Administrators cannot change a Super Admin, and nobody can grant a role above their own | `super-admin.test.ts` | Verified |
| Totals stay exact, and simultaneous changes are not lost, on MongoDB | `mongodb.test.ts`, `posting-integrity.test.ts` | Verified |
| Backup and restore | Live database backed up (248 records) and restored into a separate database; every restored record identical. Damaged files and accidental overwrites are refused | Verified on Atlas; repeat after going live |
| Damaged input never causes a server error, on any endpoint | `robustness.test.ts` (over 3,000 requests: wrong types, missing fields, huge values, unknown ids, odd searches) | Verified |
| Business edge cases | `edge-cases.test.ts` (10 people selling 5 items, part payments, reversals, credit notes, double cancellation, part deliveries, archived records, numbering changes, instant role changes) and a final check that every balance equals its transactions | Verified |
| Invoice PDF with long names, several pages, Hindi, Gujarati and the rupee sign | `pdf.test.ts` | Verified |

## Still Open Before Handover

| Item | Scope section | Needed |
| --- | --- | --- |
| Production site with HTTPS | 6, 8, 10 | Hosting on Vercel |
| Real reset emails | 2 | A Gmail address and app password for `MAIL_USER` and `MAIL_PASSWORD` |
| User acceptance testing | 9 | Real users working through agreed scenarios |
| GST totals checked against approved examples | 9 | Sample invoices from the business |
| Training session and sign-off | 10, 12 | Client meeting |
