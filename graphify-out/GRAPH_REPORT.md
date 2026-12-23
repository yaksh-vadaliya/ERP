# Graph Report - ERP  (2026-12-24)

## Corpus Check
- 143 files · ~77,803 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 6, .prisma 1)

## Summary
- 947 nodes · 2114 edges · 49 communities (42 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d834c577`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sales.ts
- copy-from-postgres.ts
- web/package.json
- lib/assistant.ts
- PaymentsPanel.tsx
- compilerOptions
- m3-m6.ts
- src/index.ts
- m2.ts
- api/package.json
- api/package.json
- PartyDirectoryInner
- Magnet.tsx
- SettingsPanel.tsx
- SalesPanel.tsx
- apiFetch
- mongo
- 3. REST API Outline (`/api/v1`)
- dependencies
- PurchasesPanel.tsx
- package.json
- shared/package.json
- ProductsPanel.tsx
- 3. Core Business Workflows
- ExpensesPanel.tsx
- scripts
- DotField.tsx
- environment
- Small Business ERP (MVP) — Screen Wireframes
- ClickSpark.tsx
- Small Business ERP — User Handover Guide
- demo-data.mjs
- PartyDirectoryPanel.tsx
- web/tsconfig.json
- Small Business ERP (MVP)
- pdf.ts
- ReportsPanel.tsx
- schemas/auth.ts
- Milestone M8 — Test & Technical Acceptance Report
- backup-db.sh
- restore-db.sh
- set-database-url.sh
- SpotlightCard.tsx
- AGENTS.md
- CLAUDE.md
- app.ts
- ShinyText.tsx
- LICENSE.md
- GradientText.tsx

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 57 edges
2. `AppShell()` - 37 edges
3. `express` - 33 edges
4. `PERMISSIONS` - 33 edges
5. `react` - 30 edges
6. `Card()` - 30 edges
7. `prisma` - 26 edges
8. `AppError` - 23 edges
9. `@prisma/client` - 22 edges
10. `asyncHandler()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `NavItem` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `AppShellProps` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `Message` --references--> `AssistantReply`  [EXTRACTED]
  apps/web/src/components/AssistantWidget.tsx → packages/shared/src/types/api.ts

## Import Cycles
- None detected.

## Communities (49 total, 7 thin omitted)

### Community 0 - "sales.ts"
Cohesion: 0.06
Nodes (90): SESSION_COOKIE_NAME, asyncHandler(), AuditInput, recordAuditEvent(), AppError, ConflictError, ForbiddenError, NotFoundError (+82 more)

### Community 1 - "copy-from-postgres.ts"
Cohesion: 0.14
Nodes (19): DAY_FIELDS, decodeResult(), encodeArgs(), HUNDREDTHS, isPlainObject(), JSON_FIELDS, Leaf, mapLeaves() (+11 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (39): dependencies, astro@^5.5.2, @astrojs/react@^4.2.1, @erp/shared@*, firebase@^13.5.1, react@^19.0.0, react-dom@^19.0.0, tailwindcss@^4.0.12 (+31 more)

### Community 3 - "lib/assistant.ts"
Cohesion: 0.08
Nodes (23): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), Intent, productStock() (+15 more)

### Community 4 - "PaymentsPanel.tsx"
Cohesion: 0.11
Nodes (25): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption, PageMeta (+17 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.07
Nodes (27): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+19 more)

### Community 7 - "src/index.ts"
Cohesion: 0.12
Nodes (23): AppShellProps, NAV_ITEMS, AssistantWidget(), GREETING, AuditRow, DashboardSummary, CANCELLED, FirebaseWebConfig (+15 more)

### Community 8 - "m2.ts"
Cohesion: 0.08
Nodes (25): CreateCustomerInput, createCustomerSchema, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, optionalGstin, optionalStateCode (+17 more)

### Community 9 - "api/package.json"
Cohesion: 0.12
Nodes (17): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cors@^2.8.17, @types/express@^5.0.0, @types/pdfkit@^0.17.7, @types/supertest@^6.0.2 (+9 more)

### Community 10 - "api/package.json"
Cohesion: 0.18
Nodes (10): argon2@^0.43.0, @types/cookie-parser@^1.4.8, @types/node@^22.13.10, name, private, type, version, argon2 (+2 more)

### Community 11 - "PartyDirectoryInner"
Cohesion: 0.32
Nodes (5): formatInr(), PartyDirectoryInner(), handleSave(), handleToggleArchive(), loadRows()

### Community 12 - "Magnet.tsx"
Cohesion: 0.13
Nodes (17): arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING, Entry, field, Magnet() (+9 more)

### Community 13 - "SettingsPanel.tsx"
Cohesion: 0.29
Nodes (6): BusinessSettingsData, SequenceRow, SettingsPanel(), SimpleMaster, TaxRateRow, UnitRow

### Community 14 - "SalesPanel.tsx"
Cohesion: 0.15
Nodes (13): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), handleCancel() (+5 more)

### Community 15 - "apiFetch"
Cohesion: 0.17
Nodes (18): ResetPasswordForm(), handleSubmit(), SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SimpleMasterCard() (+10 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, cookie-parser@^1.4.7, cors@^2.8.5, decimal.js@^10.6.0, dotenv@^16.4.7, @erp/shared@*, express@^4.21.2, helmet@^8.1.0 (+10 more)

### Community 19 - "PurchasesPanel.tsx"
Cohesion: 0.16
Nodes (12): formatInr(), GoodsReceiptRow, PoLine, PoRow, ProductOption, PurchasesInner(), handleConfirmReceipt(), handleCreatePo() (+4 more)

### Community 20 - "package.json"
Cohesion: 0.12
Nodes (15): devDependencies, @playwright/test@^1.66.1, name, private, scripts, build, dev:api, dev:web (+7 more)

### Community 21 - "shared/package.json"
Cohesion: 0.13
Nodes (16): dependencies, zod@^3.24.2, devDependencies, typescript@^5.8.2, exports, typescript, zod, main (+8 more)

### Community 22 - "ProductsPanel.tsx"
Cohesion: 0.32
Nodes (6): formatInr(), ProductsInner(), handleSave(), handleToggleArchive(), loadMasters(), loadProducts()

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "ExpensesPanel.tsx"
Cohesion: 0.12
Nodes (14): AppShell(), handleLogout(), AuditLogsInner(), AuditLogsPanel(), Card(), ExpenseRow, ExpensesInner(), handleSave() (+6 more)

### Community 25 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, db:setup, dev, prisma:generate, prisma:seed, start, test (+1 more)

### Community 26 - "DotField.tsx"
Cohesion: 0.09
Nodes (32): AppBackground(), AuthBackground(), Aurora(), AuroraProps, clamp(), compile(), link(), Program (+24 more)

### Community 27 - "environment"
Cohesion: 0.06
Nodes (34): build, environment, restart, PUBLIC_API_URL, args, context, dockerfile, depends_on (+26 more)

### Community 28 - "Small Business ERP (MVP) — Screen Wireframes"
Cohesion: 0.20
Nodes (9): 1. App Shell & Navigation, 2. Sign-In & Password Reset, 3. Dashboard (`/` — `dashboard:view`), 4. Customers & Suppliers List + Party Ledger, 5. Products, Stock On Hand & Movement History, 6. Purchase Order & Goods Receiving, 7. Sales & GST Invoice Builder, 8. Payments & Allocation + Expenses + Reports (+1 more)

### Community 29 - "ClickSpark.tsx"
Cohesion: 0.17
Nodes (15): Burst, channels(), clamp(), ClickSpark, ClickSparkEasing, ClickSparkHandle, ClickSparkProps, ClickSparkShape (+7 more)

### Community 30 - "Small Business ERP — User Handover Guide"
Cohesion: 0.22
Nodes (8): 1. Signing In & Roles, 2. Initial Configuration (`/settings`), 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`), 4. Products & Inventory (`/products`, `/inventory`), 5. Purchases & Receiving (`/purchases`), 6. Sales, GST Invoicing & Credit Notes (`/sales`), 7. Payments, Expenses & Reports (`/payments`, `/expenses`, `/reports`), Small Business ERP — User Handover Guide

### Community 31 - "demo-data.mjs"
Cohesion: 0.31
Nodes (7): call(), customers, daysAgo(), invoice(), post(), products, suppliers

### Community 32 - "PartyDirectoryPanel.tsx"
Cohesion: 0.14
Nodes (9): ForgotPasswordForm(), EMPTY_FORM, InnerProps, PartyDirectoryPanel(), PartyFormState, PartyLedgerData, PartyRow, Props (+1 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.22
Nodes (8): Architecture, Database Backup & Restore, Default Seeded Accounts, Google Sign-In (Firebase, optional), Khatavo (MVP), Local Development Setup, Production Deployment (HTTPS with Caddy), Quality & Testing Commands

### Community 38 - "pdf.ts"
Cohesion: 0.38
Nodes (6): pdfkit@^0.21.0, fmtDate(), fmtMoney(), InvoicePdfData, streamInvoicePdf(), pdfkit

### Community 39 - "ReportsPanel.tsx"
Cohesion: 0.18
Nodes (14): DashboardInner(), DashboardOverview(), formatInr(), KpiCard(), Money(), formatInr(), ReportsInner(), buildReportPath() (+6 more)

### Community 40 - "schemas/auth.ts"
Cohesion: 0.10
Nodes (20): hashPassword(), verifyPassword(), generateOpaqueToken(), CreateRoleInput, createRoleSchema, CreateUserInput, createUserSchema, firebaseSignInSchema (+12 more)

### Community 47 - "SpotlightCard.tsx"
Cohesion: 0.24
Nodes (9): clamp(), falloff(), Palette, Settings, SHAPES, SpotlightCard(), SpotlightCardProps, SpotlightShape (+1 more)

### Community 51 - "app.ts"
Cohesion: 0.09
Nodes (27): seedDatabase(), createApp(), env, envSchema, optionalText, clearCaches(), createCache(), invalidateOnWrite() (+19 more)

### Community 52 - "ShinyText.tsx"
Cohesion: 0.18
Nodes (11): blend(), clamp(), Easing, EASINGS, FALLOFF, parseColor(), Settings, ShinyText() (+3 more)

### Community 56 - "GradientText.tsx"
Cohesion: 0.29
Nodes (7): ANGLES, clamp(), GradientText(), GradientTextProps, Settings, Variant, VARIANTS

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 400 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `src/index.ts` to `web/package.json`, `PaymentsPanel.tsx`, `Magnet.tsx`, `SettingsPanel.tsx`, `SalesPanel.tsx`, `apiFetch`, `PurchasesPanel.tsx`, `ExpensesPanel.tsx`, `DotField.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`, `SpotlightCard.tsx`, `ShinyText.tsx`, `GradientText.tsx`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sales.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06288448393711552 - nodes in this community are weakly interconnected._
- **Why does `PERMISSIONS` connect `src/index.ts` to `sales.ts`, `lib/assistant.ts`, `PaymentsPanel.tsx`, `SettingsPanel.tsx`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`, `schemas/auth.ts`, `app.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `copy-from-postgres.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13852813852813853 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `PaymentsPanel.tsx`, `src/index.ts`, `PartyDirectoryInner`, `SettingsPanel.tsx`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06707317073170732 - nodes in this community are weakly interconnected._