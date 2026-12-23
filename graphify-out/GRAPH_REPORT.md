# Graph Report - ERP  (2026-12-24)

## Corpus Check
- 140 files · ~76,059 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 6, .prisma 1)

## Summary
- 919 nodes · 2045 edges · 50 communities (43 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a6731ccc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sales.ts
- copy-from-postgres.ts
- web/package.json
- PaymentsPanel.tsx
- compilerOptions
- m3-m6.ts
- AppShell.tsx
- m2.ts
- api/package.json
- Magnet.tsx
- Card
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
- useDarkMode
- Milestone M8 — Test & Technical Acceptance Report
- backup-db.sh
- restore-db.sh
- set-database-url.sh
- Aurora.tsx
- SpotlightCard.tsx
- AGENTS.md
- CLAUDE.md
- seed.ts
- ShinyText.tsx
- app.ts
- LICENSE.md
- GradientText.tsx
- cache.ts

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 56 edges
2. `AppShell()` - 37 edges
3. `PERMISSIONS` - 33 edges
4. `express` - 33 edges
5. `Card()` - 30 edges
6. `react` - 29 edges
7. `prisma` - 26 edges
8. `AppError` - 21 edges
9. `@prisma/client` - 21 edges
10. `asyncHandler()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `NavItem` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `Message` --references--> `AssistantReply`  [EXTRACTED]
  apps/web/src/components/AssistantWidget.tsx → packages/shared/src/types/api.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts
- `RoleRow` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/UsersAndRolesPanel.tsx → packages/shared/src/permissions.ts

## Import Cycles
- None detected.

## Communities (50 total, 7 thin omitted)

### Community 0 - "sales.ts"
Cohesion: 0.06
Nodes (91): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), productStock(), rupees() (+83 more)

### Community 1 - "copy-from-postgres.ts"
Cohesion: 0.12
Nodes (21): decimal.js@^10.6.0, DAY_FIELDS, decodeResult(), encodeArgs(), HUNDREDTHS, isPlainObject(), JSON_FIELDS, Leaf (+13 more)

### Community 2 - "web/package.json"
Cohesion: 0.08
Nodes (32): dependencies, astro@^5.5.2, @astrojs/react@^4.2.1, @erp/shared@*, react@^19.0.0, react-dom@^19.0.0, tailwindcss@^4.0.12, @tailwindcss/vite@^4.0.12 (+24 more)

### Community 4 - "PaymentsPanel.tsx"
Cohesion: 0.11
Nodes (25): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption, PageMeta (+17 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.07
Nodes (27): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+19 more)

### Community 7 - "AppShell.tsx"
Cohesion: 0.11
Nodes (19): AppShell(), handleLogout(), NAV_ITEMS, AssistantWidget(), GREETING, LoginForm(), handleSubmit(), BusinessSettingsData (+11 more)

### Community 8 - "m2.ts"
Cohesion: 0.08
Nodes (25): CreateCustomerInput, createCustomerSchema, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, optionalGstin, optionalStateCode (+17 more)

### Community 9 - "api/package.json"
Cohesion: 0.10
Nodes (25): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cookie-parser@^1.4.8, @types/cors@^2.8.17, @types/express@^5.0.0, @types/node@^22.13.10 (+17 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.13
Nodes (17): arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING, Entry, field, Magnet() (+9 more)

### Community 13 - "Card"
Cohesion: 0.43
Nodes (4): AuditLogsInner(), AuditLogsPanel(), AuditRow, Card()

### Community 14 - "SalesPanel.tsx"
Cohesion: 0.12
Nodes (14): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), handleCancel() (+6 more)

### Community 15 - "apiFetch"
Cohesion: 0.22
Nodes (16): SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SimpleMasterCard(), handleAdd(), handleArchiveToggle() (+8 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, argon2@^0.43.0, cookie-parser@^1.4.7, cors@^2.8.5, dotenv@^16.4.7, @erp/shared@*, express@^4.21.2, helmet@^8.1.0 (+8 more)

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
Cohesion: 0.18
Nodes (11): formatInr(), MasterItem, ProductRow, ProductsInner(), handleSave(), handleToggleArchive(), loadMasters(), loadProducts() (+3 more)

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "ExpensesPanel.tsx"
Cohesion: 0.24
Nodes (8): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption

### Community 25 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, db:setup, dev, prisma:generate, prisma:seed, start, test (+1 more)

### Community 26 - "DotField.tsx"
Cohesion: 0.19
Nodes (16): buildDots(), chroma(), clamp(), compile(), DotField(), DotFieldProps, lensReach(), link() (+8 more)

### Community 27 - "environment"
Cohesion: 0.06
Nodes (32): build, environment, restart, PUBLIC_API_URL, args, context, dockerfile, depends_on (+24 more)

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
Cohesion: 0.16
Nodes (11): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), handleSave(), handleToggleArchive(), loadRows(), PartyDirectoryPanel() (+3 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.25
Nodes (7): Architecture, Database Backup & Restore, Default Seeded Accounts, Khatavo (MVP), Local Development Setup, Production Deployment (HTTPS with Caddy), Quality & Testing Commands

### Community 38 - "pdf.ts"
Cohesion: 0.38
Nodes (6): pdfkit@^0.21.0, fmtDate(), fmtMoney(), InvoicePdfData, streamInvoicePdf(), pdfkit

### Community 39 - "ReportsPanel.tsx"
Cohesion: 0.17
Nodes (16): DashboardInner(), DashboardOverview(), DashboardSummary, formatInr(), KpiCard(), Money(), formatInr(), ReportsInner() (+8 more)

### Community 40 - "schemas/auth.ts"
Cohesion: 0.06
Nodes (39): env, envSchema, SESSION_COOKIE_NAME, Intent, hashPassword(), verifyPassword(), generateOpaqueToken(), hashOpaqueToken() (+31 more)

### Community 41 - "useDarkMode"
Cohesion: 0.20
Nodes (11): AppBackground(), AuthBackground(), ForgotPasswordForm(), ResetPasswordForm(), handleSubmit(), ThemeToggle(), isDarkNow(), setDarkMode() (+3 more)

### Community 46 - "Aurora.tsx"
Cohesion: 0.31
Nodes (9): Aurora(), AuroraProps, clamp(), compile(), link(), Program, Settings, toOklch() (+1 more)

### Community 47 - "SpotlightCard.tsx"
Cohesion: 0.24
Nodes (9): clamp(), falloff(), Palette, Settings, SHAPES, SpotlightCard(), SpotlightCardProps, SpotlightShape (+1 more)

### Community 51 - "seed.ts"
Cohesion: 0.29
Nodes (8): seedDatabase(), runDbTests, runDbTests, runDbTests, runDbTests, dotenv, supertest, vitest

### Community 52 - "ShinyText.tsx"
Cohesion: 0.18
Nodes (11): blend(), clamp(), Easing, EASINGS, FALLOFF, parseColor(), Settings, ShinyText() (+3 more)

### Community 54 - "app.ts"
Cohesion: 0.22
Nodes (10): createApp(), lastRequest, noteActivity(), pingDatabase(), startKeepAlive(), ping(), errorHandler(), v1Router (+2 more)

### Community 56 - "GradientText.tsx"
Cohesion: 0.29
Nodes (7): ANGLES, clamp(), GradientText(), GradientTextProps, Settings, Variant, VARIANTS

### Community 58 - "cache.ts"
Cohesion: 0.31
Nodes (4): clearCaches(), createCache(), invalidateOnWrite(), stores

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 388 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `useDarkMode` to `web/package.json`, `PaymentsPanel.tsx`, `AppShell.tsx`, `Magnet.tsx`, `Card`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `DotField.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`, `Aurora.tsx`, `SpotlightCard.tsx`, `ShinyText.tsx`, `GradientText.tsx`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sales.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.058711520152332594 - nodes in this community are weakly interconnected._
- **Why does `PERMISSIONS` connect `sales.ts` to `PaymentsPanel.tsx`, `AppShell.tsx`, `Card`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`, `schemas/auth.ts`, `seed.ts`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Should `copy-from-postgres.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12318840579710146 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `PaymentsPanel.tsx`, `AppShell.tsx`, `Card`, `SalesPanel.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `ReportsPanel.tsx`, `useDarkMode`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08021390374331551 - nodes in this community are weakly interconnected._