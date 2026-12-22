# Milestone M8 — Test & Technical Acceptance Report

**Project:** Small Business ERP (MVP)  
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
