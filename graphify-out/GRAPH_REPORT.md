# Graph Report - ERP  (2026-12-22)

## Corpus Check
- 136 files · ~76,641 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 6, .toml 1, .prisma 1)

## Summary
- 1001 nodes · 2167 edges · 57 communities (50 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b995576d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sales.ts
- 20261217171116_add_m2_settings_masters_parties_products/migration.sql
- web/package.json
- BaseLayout.astro
- PaymentsPanel.tsx
- compilerOptions
- m3-m6.ts
- AppShell.tsx
- m2.ts
- api/package.json
- 20261216185555_init_m1/migration.sql
- schemas/auth.ts
- Magnet.tsx
- DashboardOverview.tsx
- SalesPanel.tsx
- apiFetch
- postgres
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
- services
- caddy
- postgres
- Small Business ERP (MVP)
- pdf.ts
- build
- api
- healthcheck
- Milestone M8 — Test & Technical Acceptance Report
- backup-db.sh
- restore-db.sh
- set-database-url.sh
- 20261220204326_add_m3_to_m6_transactions/migration.sql
- "Expense"
- "GoodsReceipt"
- AGENTS.md
- CLAUDE.md
- lib/assistant.ts
- ShinyText.tsx
- SpotlightCard.tsx
- api/package.json
- LICENSE.md
- GradientText.tsx

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 56 edges
2. `AppShell()` - 37 edges
3. `express` - 31 edges
4. `Card()` - 30 edges
5. `react` - 29 edges
6. `prisma` - 23 edges
7. `AppError` - 21 edges
8. `@prisma/client` - 21 edges
9. `asyncHandler()` - 20 edges
10. `ApiClientError` - 19 edges

## Surprising Connections (you probably didn't know these)
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts
- `loadMasters()` --calls--> `apiFetch()`  [EXTRACTED]
  apps/web/src/components/ProductsPanel.tsx → apps/web/src/lib/api.ts
- `handleSubmit()` --calls--> `apiFetch()`  [EXTRACTED]
  apps/web/src/components/ResetPasswordForm.tsx → apps/web/src/lib/api.ts
- `AppBackground()` --calls--> `useDarkMode()`  [EXTRACTED]
  apps/web/src/components/AppBackground.tsx → apps/web/src/lib/theme.ts

## Import Cycles
- None detected.

## Communities (57 total, 7 thin omitted)

### Community 0 - "sales.ts"
Cohesion: 0.06
Nodes (94): prisma, seedDatabase(), createApp(), env, envSchema, SESSION_COOKIE_NAME, asyncHandler(), AuditInput (+86 more)

### Community 1 - "20261217171116_add_m2_settings_masters_parties_products/migration.sql"
Cohesion: 0.15
Nodes (23): "Category", Category_name_key, "Customer", Customer_code_key, Customer_gstin_idx, Customer_isArchived_name_idx, Customer_phone_idx, "ExpenseCategory" (+15 more)

### Community 2 - "web/package.json"
Cohesion: 0.08
Nodes (32): dependencies, astro@^5.5.2, @astrojs/react@^4.2.1, @erp/shared@*, react@^19.0.0, react-dom@^19.0.0, tailwindcss@^4.0.12, @tailwindcss/vite@^4.0.12 (+24 more)

### Community 3 - "BaseLayout.astro"
Cohesion: 0.14
Nodes (18): AuthBackground(), ForgotPasswordForm(), Aurora(), AuroraProps, clamp(), compile(), link(), Program (+10 more)

### Community 4 - "PaymentsPanel.tsx"
Cohesion: 0.18
Nodes (15): formatInr(), MethodOption, OpenDoc, PartyOption, PaymentsInner(), handleReverse(), handleSave(), loadAll() (+7 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.07
Nodes (27): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+19 more)

### Community 7 - "AppShell.tsx"
Cohesion: 0.10
Nodes (19): AppBackground(), AppShell(), handleLogout(), AppShellProps, NAV_ITEMS, NavItem, LoginForm(), handleSubmit() (+11 more)

### Community 8 - "m2.ts"
Cohesion: 0.07
Nodes (26): CreateCustomerInput, createCustomerSchema, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, INDIAN_STATES, optionalGstin (+18 more)

### Community 9 - "api/package.json"
Cohesion: 0.12
Nodes (17): devDependencies, prisma@^6.6.0, supertest@^7.1.0, @types/cors@^2.8.17, @types/express@^5.0.0, @types/node@^22.13.10, @types/pdfkit@^0.17.7, @types/supertest@^6.0.2 (+9 more)

### Community 10 - "20261216185555_init_m1/migration.sql"
Cohesion: 0.14
Nodes (25): "AuditEvent", AuditEvent_actorUserId_createdAt_idx, AuditEvent_createdAt_idx, AuditEvent_entityType_entityId_idx, "BusinessSettings", "IdempotencyRecord", IdempotencyRecord_createdAt_idx, IdempotencyRecord_key_key (+17 more)

### Community 11 - "schemas/auth.ts"
Cohesion: 0.08
Nodes (27): hashPassword(), verifyPassword(), generateOpaqueToken(), hashOpaqueToken(), AuthContext, authRouter, PartyRouterConfig, DEFAULT_STAFF_PERMISSIONS (+19 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.10
Nodes (20): AssistantWidget(), GREETING, Message, arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING (+12 more)

### Community 13 - "DashboardOverview.tsx"
Cohesion: 0.17
Nodes (16): DashboardInner(), DashboardOverview(), DashboardSummary, formatInr(), KpiCard(), Money(), formatInr(), ReportsInner() (+8 more)

### Community 14 - "SalesPanel.tsx"
Cohesion: 0.15
Nodes (13): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), handleCancel() (+5 more)

### Community 15 - "apiFetch"
Cohesion: 0.13
Nodes (22): BusinessSettingsData, SequenceRow, SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SettingsPanel() (+14 more)

### Community 16 - "postgres"
Cohesion: 0.11
Nodes (18): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+10 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (PostgreSQL / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, argon2@^0.43.0, cookie-parser@^1.4.7, cors@^2.8.5, dotenv@^16.4.7, @erp/shared@*, express@^4.21.2, helmet@^8.1.0 (+8 more)

### Community 19 - "PurchasesPanel.tsx"
Cohesion: 0.10
Nodes (21): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption, PageMeta (+13 more)

### Community 20 - "package.json"
Cohesion: 0.12
Nodes (14): devDependencies, @playwright/test@^1.66.1, name, private, scripts, build, dev:api, dev:web (+6 more)

### Community 21 - "shared/package.json"
Cohesion: 0.13
Nodes (16): dependencies, zod@^3.24.2, devDependencies, typescript@^5.8.2, exports, typescript, zod, main (+8 more)

### Community 22 - "ProductsPanel.tsx"
Cohesion: 0.18
Nodes (11): formatInr(), MasterItem, ProductRow, ProductsInner(), handleSave(), handleToggleArchive(), loadMasters(), loadProducts() (+3 more)

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "ExpensesPanel.tsx"
Cohesion: 0.24
Nodes (8): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption

### Community 25 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, dev, prisma:deploy, prisma:generate, prisma:migrate, prisma:seed, start (+2 more)

### Community 26 - "DotField.tsx"
Cohesion: 0.19
Nodes (16): buildDots(), chroma(), clamp(), compile(), DotField(), DotFieldProps, lensReach(), link() (+8 more)

### Community 27 - "environment"
Cohesion: 0.20
Nodes (10): environment, COOKIE_SECURE, CORS_ORIGIN, DATABASE_URL, NODE_ENV, PORT, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (+2 more)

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
Nodes (12): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), handleSave(), handleToggleArchive(), loadRows(), PartyDirectoryPanel() (+4 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 34 - "services"
Cohesion: 0.25
Nodes (7): services, web, volumes, caddy_config, caddy_data, erp_pgdata_prod, restart

### Community 35 - "caddy"
Cohesion: 0.25
Nodes (8): depends_on, environment, image, ports, restart, volumes, ERP_DOMAIN, caddy

### Community 36 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, environment, image, restart, volumes, postgres

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.25
Nodes (7): Architecture, Database Backup & Restore, Default Seeded Accounts, Khatavo (MVP), Local Development Setup, Production Deployment (HTTPS with Caddy), Quality & Testing Commands

### Community 38 - "pdf.ts"
Cohesion: 0.38
Nodes (6): pdfkit@^0.21.0, fmtDate(), fmtMoney(), InvoicePdfData, streamInvoicePdf(), pdfkit

### Community 39 - "build"
Cohesion: 0.40
Nodes (6): build, PUBLIC_API_URL, args, context, dockerfile, build

### Community 40 - "api"
Cohesion: 0.40
Nodes (5): depends_on, restart, postgres, condition, api

### Community 41 - "healthcheck"
Cohesion: 0.40
Nodes (5): interval, retries, test, timeout, healthcheck

### Community 46 - "20261220204326_add_m3_to_m6_transactions/migration.sql"
Cohesion: 0.16
Nodes (23): "CreditNote", CreditNote_creditNoteNumber_key, CreditNote_customerId_issueDate_idx, CreditNote_salesInvoiceId_idx, "CreditNoteLine", CreditNoteLine_creditNoteId_idx, "CustomerReceipt", CustomerReceipt_customerId_receiptDate_idx (+15 more)

### Community 47 - ""Expense""
Cohesion: 0.17
Nodes (12): "PaymentMethod", PaymentMethod_name_key, "Expense", Expense_categoryId_status_idx, Expense_expenseDate_idx, Expense_expenseNumber_key, "PaymentAllocation", PaymentAllocation_goodsReceiptId_idx (+4 more)

### Community 48 - ""GoodsReceipt""
Cohesion: 0.18
Nodes (12): "GoodsReceipt", GoodsReceipt_purchaseOrderId_idx, GoodsReceipt_receiptNumber_key, GoodsReceipt_supplierId_receiptDate_idx, "GoodsReceiptLine", GoodsReceiptLine_goodsReceiptId_idx, "PurchaseOrder", PurchaseOrder_orderDate_idx (+4 more)

### Community 51 - "lib/assistant.ts"
Cohesion: 0.13
Nodes (11): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), Intent, productStock() (+3 more)

### Community 52 - "ShinyText.tsx"
Cohesion: 0.18
Nodes (11): blend(), clamp(), Easing, EASINGS, FALLOFF, parseColor(), Settings, ShinyText() (+3 more)

### Community 53 - "SpotlightCard.tsx"
Cohesion: 0.16
Nodes (14): AuditLogsInner(), AuditLogsPanel(), AuditRow, Card(), clamp(), falloff(), Palette, Settings (+6 more)

### Community 54 - "api/package.json"
Cohesion: 0.18
Nodes (10): decimal.js@^10.6.0, tsx@^4.19.3, @types/cookie-parser@^1.4.8, name, private, type, version, decimal.js (+2 more)

### Community 56 - "GradientText.tsx"
Cohesion: 0.29
Nodes (7): ANGLES, clamp(), GradientText(), GradientTextProps, Settings, Variant, VARIANTS

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 401 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `SpotlightCard.tsx` to `web/package.json`, `BaseLayout.astro`, `PaymentsPanel.tsx`, `AppShell.tsx`, `Magnet.tsx`, `DashboardOverview.tsx`, `SalesPanel.tsx`, `apiFetch`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `DotField.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `ShinyText.tsx`, `GradientText.tsx`?**
  _High betweenness centrality (0.127) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sales.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05786972323175846 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `BaseLayout.astro`, `PaymentsPanel.tsx`, `AppShell.tsx`, `Magnet.tsx`, `DashboardOverview.tsx`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `SpotlightCard.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08021390374331551 - nodes in this community are weakly interconnected._
- **Why does `express` connect `sales.ts` to `schemas/auth.ts`, `dependencies`, `pdf.ts`, `api/package.json`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `BaseLayout.astro` be split into smaller, more focused modules?**
  _Cohesion score 0.1396011396011396 - nodes in this community are weakly interconnected._