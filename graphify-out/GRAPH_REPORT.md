# Graph Report - ERP  (2026-12-25)

## Corpus Check
- 185 files · ~98,494 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 8, .prisma 1)

## Summary
- 1249 nodes · 2925 edges · 63 communities (53 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a08ee35a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- parties.ts
- lib/api.ts
- web/package.json
- LedgerDemo
- ExpensesPanel.tsx
- compilerOptions
- m3-m6.ts
- react
- m2.ts
- api/package.json
- api/package.json
- schemas/auth.ts
- Magnet.tsx
- api/package.json
- fields.ts
- apiFetch
- mongo
- 3. REST API Outline (`/api/v1`)
- dependencies
- sales.ts
- package.json
- shared/package.json
- ProductsPanel.tsx
- 3. Core Business Workflows
- DatabaseStore
- scripts
- GradientText.tsx
- environment
- Small Business ERP (MVP) — Screen Wireframes
- ClickSpark.tsx
- Small Business ERP — User Handover Guide
- demo-data.mjs
- PartyDirectoryPanel.tsx
- web/tsconfig.json
- partial.ts
- react
- vercel.json
- Small Business ERP (MVP)
- pdf.ts
- SettingsPanel.tsx
- businessSetup.ts
- Milestone M8 — Test & Technical Acceptance Report
- fixedPoint.ts
- SalesInner
- set-database-url.sh
- resetCode.ts
- react
- v1/index.ts
- AGENTS.md
- CLAUDE.md
- app.ts
- ExpensesPanel.tsx
- purchases.ts
- Card
- LICENSE.md
- v1/auth.ts
- middleware/auth.ts
- argon2
- cookie-parser
- @fontsource/noto-sans-gujarati@^5.3.1
- nodemailer
- @vercel/functions

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 63 edges
2. `AppShell()` - 40 edges
3. `express` - 37 edges
4. `react` - 36 edges
5. `prisma` - 32 edges
6. `Card()` - 30 edges
7. `AppError` - 29 edges
8. `PERMISSIONS` - 28 edges
9. `@prisma/client` - 25 edges
10. `vitest` - 25 edges

## Surprising Connections (you probably didn't know these)
- `Changes to know about` --references--> `partialForUpdate()`  [INFERRED]
  docs/DEPENDENCY_AUDIT.md → packages/shared/src/schemas/partial.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `NavItem` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `AppShellProps` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts

## Import Cycles
- None detected.

## Communities (63 total, 10 thin omitted)

### Community 0 - "parties.ts"
Cohesion: 0.09
Nodes (29): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), Intent, period() (+21 more)

### Community 1 - "lib/api.ts"
Cohesion: 0.27
Nodes (7): GREETING, Message, explain(), ApiErrorBody, ApiSuccess, AssistantReply, PaginationMeta

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (35): dependencies, astro@^7.5.3, @astrojs/react@^7.1.11, @erp/shared@*, firebase@^13.5.1, @fontsource/rozha-one@^5.3.1, react@^19.0.0, react-dom@^19.0.0 (+27 more)

### Community 3 - "LedgerDemo"
Cohesion: 0.39
Nodes (8): Entry, LedgerDemo(), pay(), receive(), sell(), write(), rupees(), START

### Community 4 - "ExpensesPanel.tsx"
Cohesion: 0.09
Nodes (30): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption, PageMeta (+22 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.08
Nodes (25): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+17 more)

### Community 7 - "react"
Cohesion: 0.10
Nodes (28): AppShellProps, authButton, AuthError(), authInput, PasswordField(), PasswordProps, AuthLayout(), ForgotPasswordForm() (+20 more)

### Community 8 - "m2.ts"
Cohesion: 0.08
Nodes (25): CreateCustomerInput, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, GSTIN_NEEDED, GSTIN_STATE, optionalGstin (+17 more)

### Community 9 - "api/package.json"
Cohesion: 0.10
Nodes (21): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cors@^2.8.17, @types/express@^5.0.0, @types/node@^22.13.10, @types/nodemailer@^8.0.2 (+13 more)

### Community 10 - "api/package.json"
Cohesion: 0.25
Nodes (7): createCustomerSchema, updateCustomerSchema, updateProductSchema, updateSupplierSchema, updateTaxRateSchema, updateExpenseSchema, updateSalesInvoiceSchema

### Community 11 - "schemas/auth.ts"
Cohesion: 0.12
Nodes (16): CreateRoleInput, CreateUserInput, createUserSchema, firebaseSignInSchema, LoginInput, PasswordResetConfirmInput, passwordResetConfirmSchema, PasswordResetRequestInput (+8 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.13
Nodes (17): arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING, Entry, field, Magnet() (+9 more)

### Community 13 - "api/package.json"
Cohesion: 0.15
Nodes (12): decimal.js@^10.6.0, @erp/shared@*, @fontsource/noto-sans-devanagari@^5.3.2, @types/cookie-parser@^1.4.8, @erp/shared, name, private, type (+4 more)

### Community 14 - "fields.ts"
Cohesion: 0.36
Nodes (8): openShop(), day(), hasDecimals(), isRealDay(), money(), optionalDay, positiveMoney(), quantity()

### Community 15 - "apiFetch"
Cohesion: 0.15
Nodes (23): PurchasesInner(), changeSort(), handleConfirmReceipt(), handleCreatePo(), loadAll(), runAction(), showFirstPage(), SettingsInner() (+15 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, express-rate-limit@^8.7.6, helmet@^8.1.0, jose@^6.3.1, mongodb@^8.0.0 (+10 more)

### Community 19 - "sales.ts"
Cohesion: 0.13
Nodes (28): main(), AuditInput, recordAuditEvent(), getBusiness(), withoutGst(), executeIdempotent(), replay(), LockableTable (+20 more)

### Community 20 - "package.json"
Cohesion: 0.07
Nodes (27): devDependencies, @playwright/test@^1.66.1, engines, node, name, overrides, @prisma/config, svgo (+19 more)

### Community 21 - "shared/package.json"
Cohesion: 0.13
Nodes (16): dependencies, zod@^4.6.7, devDependencies, typescript@^5.8.2, exports, typescript, zod, main (+8 more)

### Community 22 - "ProductsPanel.tsx"
Cohesion: 0.15
Nodes (14): formatInr(), MasterItem, ProductRow, ProductsInner(), changeSort(), handleSave(), handleToggleArchive(), loadMasters() (+6 more)

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "DatabaseStore"
Cohesion: 0.16
Nodes (8): inBackground(), DatabaseStore, account(), address(), limiter(), limitFailures, limitPasswordReset, limitSignIn

### Community 25 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:add-businesses, db:backup, db:restore, db:setup, dev, mail:check (+6 more)

### Community 26 - "GradientText.tsx"
Cohesion: 0.29
Nodes (7): ANGLES, clamp(), GradientText(), GradientTextProps, Settings, Variant, VARIANTS

### Community 27 - "environment"
Cohesion: 0.06
Nodes (36): build, environment, restart, PUBLIC_API_URL, args, context, dockerfile, depends_on (+28 more)

### Community 28 - "Small Business ERP (MVP) — Screen Wireframes"
Cohesion: 0.20
Nodes (9): 1. App Shell & Navigation, 2. Sign-In & Password Reset, 3. Dashboard (`/` — `dashboard:view`), 4. Customers & Suppliers List + Party Ledger, 5. Products, Stock On Hand & Movement History, 6. Purchase Order & Goods Receiving, 7. Sales & GST Invoice Builder, 8. Payments & Allocation + Expenses + Reports (+1 more)

### Community 29 - "ClickSpark.tsx"
Cohesion: 0.17
Nodes (15): Burst, channels(), clamp(), ClickSpark, ClickSparkEasing, ClickSparkHandle, ClickSparkProps, ClickSparkShape (+7 more)

### Community 30 - "Small Business ERP — User Handover Guide"
Cohesion: 0.13
Nodes (14): 1. Signing In & Roles, 2. Initial Configuration (`/settings`), 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`), 4. Products & Inventory (`/products`, `/inventory`), 5. Purchases & Receiving (`/purchases`), 6. Sales, GST Invoicing & Credit Notes (`/sales`), 7. Payments, Expenses & Reports (`/payments`, `/expenses`, `/reports`), 8. Help, Appearance & Your Session (+6 more)

### Community 31 - "demo-data.mjs"
Cohesion: 0.31
Nodes (7): call(), customers, daysAgo(), invoice(), post(), products, suppliers

### Community 32 - "PartyDirectoryPanel.tsx"
Cohesion: 0.10
Nodes (15): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), changeSort(), handleSave(), handleToggleArchive(), loadRows() (+7 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 34 - "partial.ts"
Cohesion: 0.20
Nodes (8): Changes to know about, Dependency audit, 24 December 2026, Not covered, Why Prisma was not upgraded, Why the Astro advisories did not apply, partialForUpdate(), UpdateShape, WithoutDefault

### Community 35 - "react"
Cohesion: 0.12
Nodes (22): KpiCard(), LandingPage(), PARTS, QUESTIONS, ENTRIES, LedgerPreview(), rupees(), clamp() (+14 more)

### Community 36 - "vercel.json"
Cohesion: 0.17
Nodes (11): includeFiles, maxDuration, buildCommand, framework, functions, api/index.mjs, headers, outputDirectory (+3 more)

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.13
Nodes (14): Architecture, Database Backup & Restore, Default Seeded Accounts, Google Sign-In (Firebase, optional), Hosting on Vercel, Khatavo (MVP), Local Development Setup, Moving an older database (+6 more)

### Community 38 - "pdf.ts"
Cohesion: 0.13
Nodes (23): Column, fmtDate(), GST_COLUMNS, InvoicePdfData, money(), PLAIN_COLUMNS, rupees(), streamInvoicePdf() (+15 more)

### Community 40 - "SettingsPanel.tsx"
Cohesion: 0.08
Nodes (34): AuthContext, PartyRouterConfig, AppShell(), handleLogout(), NAV_ITEMS, NavItem, AssistantWidget(), CannotOpen() (+26 more)

### Community 41 - "businessSetup.ts"
Cohesion: 0.13
Nodes (14): CATEGORIES, EXPENSE_CATEGORIES, PAYMENT_METHODS, PREFIXES, Profile, ROLES, TAX_RATES, UNITS (+6 more)

### Community 42 - "Milestone M8 — Test & Technical Acceptance Report"
Cohesion: 0.40
Nodes (4): Coverage by Scope Section, Milestone M8 — Test & Technical Acceptance Report, Still Open Before Handover, Technical Acceptance Checklist Status

### Community 43 - "fixedPoint.ts"
Cohesion: 0.06
Nodes (31): lines(), main(), SKIP, check(), Line, main(), read(), DAY_FIELDS (+23 more)

### Community 44 - "SalesInner"
Cohesion: 0.22
Nodes (9): formatInr(), SalesInner(), changeSort(), handleCancel(), handleFinalize(), handleIssueCreditNote(), handleSaveDraft(), loadAll() (+1 more)

### Community 46 - "resetCode.ts"
Cohesion: 0.23
Nodes (15): checkMail(), local, sendAccountExists(), sendCode(), sendResetCode(), sendSignUpCode(), checkResetCode(), CODE_MINUTES (+7 more)

### Community 47 - "react"
Cohesion: 0.31
Nodes (9): Aurora(), AuroraProps, clamp(), compile(), link(), Program, Settings, toOklch() (+1 more)

### Community 48 - "v1/index.ts"
Cohesion: 0.11
Nodes (28): asyncHandler(), validateBody(), assistantRouter, questionSchema, auditRouter, authRouter, dashboardRouter, healthRouter (+20 more)

### Community 51 - "app.ts"
Cohesion: 0.05
Nodes (65): requireChosenDatabase(), addUser(), completeFullAccessRoles(), FIRST_BUSINESS, seedDatabase(), createApp(), env, envSchema (+57 more)

### Community 52 - "ExpensesPanel.tsx"
Cohesion: 0.11
Nodes (17): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption (+9 more)

### Community 53 - "purchases.ts"
Cohesion: 0.23
Nodes (12): calculateLineAmounts(), computeRoundOff(), LineCalcInput, LineCalcResult, round3(), ApplyStockInput, applyStockMovement(), getStockStatus() (+4 more)

### Community 54 - "Card"
Cohesion: 0.11
Nodes (24): AuditLogsInner(), AuditLogsPanel(), AuditRow, Card(), DashboardInner(), DashboardOverview(), DashboardSummary, formatInr() (+16 more)

### Community 57 - "v1/auth.ts"
Cohesion: 0.16
Nodes (17): firebaseWebConfig, mailEnabled, verifyPassword(), generateOpaqueToken(), hashOpaqueToken(), authenticate(), describeAccess(), requireAccount() (+9 more)

### Community 58 - "middleware/auth.ts"
Cohesion: 0.16
Nodes (15): AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, googleKeys, verifyGoogleSignIn(), Express (+7 more)

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 498 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `lib/api.ts`, `web/package.json`, `LedgerDemo`, `ExpensesPanel.tsx`, `react`, `Magnet.tsx`, `ProductsPanel.tsx`, `GradientText.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `SettingsPanel.tsx`, `react`, `ExpensesPanel.tsx`, `Card`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `parties.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08859357696567 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `lib/api.ts`, `ExpensesPanel.tsx`, `react`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `SettingsPanel.tsx`, `SalesInner`, `ExpensesPanel.tsx`, `Card`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07357357357357357 - nodes in this community are weakly interconnected._
- **Why does `PERMISSIONS` connect `v1/index.ts` to `ExpensesPanel.tsx`, `schemas/auth.ts`, `sales.ts`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `SettingsPanel.tsx`, `businessSetup.ts`, `app.ts`, `ExpensesPanel.tsx`, `purchases.ts`, `Card`, `v1/auth.ts`, `middleware/auth.ts`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `ExpensesPanel.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08858858858858859 - nodes in this community are weakly interconnected._