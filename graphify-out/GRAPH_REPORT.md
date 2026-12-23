# Graph Report - ERP  (2026-12-24)

## Corpus Check
- 161 files · ~88,100 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 7, .prisma 1)

## Summary
- 1103 nodes · 2470 edges · 62 communities (55 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 32 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7a28876f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- src/index.ts
- sales.ts
- web/package.json
- AppShell.tsx
- PaymentsPanel.tsx
- compilerOptions
- m3-m6.ts
- react
- m2.ts
- api/package.json
- api/package.json
- PartyDirectoryInner
- Magnet.tsx
- api/package.json
- fields.ts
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
- partial.ts
- Card
- prisma.ts
- Small Business ERP (MVP)
- pdf.ts
- PERMISSIONS
- schemas/auth.ts
- parties.ts
- Milestone M8 — Test & Technical Acceptance Report
- fixedPoint.ts
- SalesInner
- set-database-url.sh
- middleware/auth.ts
- GradientText.tsx
- lib/api.ts
- AGENTS.md
- CLAUDE.md
- app.ts
- Aurora.tsx
- useDarkMode
- GoogleSignIn.tsx
- LICENSE.md
- InventoryPanel.tsx
- PartyDirectoryInner
- ApiClientError
- decimal.js
- @types/supertest@^6.0.2
- typescript@^5.8.2

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 57 edges
2. `AppShell()` - 37 edges
3. `express` - 36 edges
4. `react` - 31 edges
5. `Card()` - 30 edges
6. `PERMISSIONS` - 30 edges
7. `prisma` - 28 edges
8. `AppError` - 27 edges
9. `@prisma/client` - 23 edges
10. `vitest` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Changes to know about` --references--> `partialForUpdate()`  [INFERRED]
  docs/DEPENDENCY_AUDIT.md → packages/shared/src/schemas/partial.ts
- `Props` --references--> `AuthenticatedUser`  [EXTRACTED]
  apps/web/src/components/GoogleSignIn.tsx → packages/shared/src/types/api.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `NavItem` --references--> `PermissionKey`  [EXTRACTED]
  apps/web/src/components/AppShell.tsx → packages/shared/src/permissions.ts
- `Intent` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/lib/assistant.ts → packages/shared/src/permissions.ts

## Import Cycles
- None detected.

## Communities (62 total, 7 thin omitted)

### Community 0 - "src/index.ts"
Cohesion: 0.14
Nodes (24): asyncHandler(), requireAuth(), validateBody(), assistantRouter, questionSchema, auditRouter, dashboardRouter, healthRouter (+16 more)

### Community 1 - "sales.ts"
Cohesion: 0.11
Nodes (18): AppError, NotFoundError, calculateLineAmounts(), computeRoundOff(), round3(), applyStockMovement(), requireUsable(), buildPoLines() (+10 more)

### Community 2 - "web/package.json"
Cohesion: 0.08
Nodes (33): dependencies, astro@^7.5.3, @astrojs/react@^7.1.11, @erp/shared@*, firebase@^13.5.1, react@^19.0.0, react-dom@^19.0.0, tailwindcss@^4.3.5 (+25 more)

### Community 3 - "AppShell.tsx"
Cohesion: 0.17
Nodes (14): PartyRouterConfig, AppShell(), handleLogout(), AppShellProps, NAV_ITEMS, NavItem, AssistantWidget(), RoleRow (+6 more)

### Community 4 - "PaymentsPanel.tsx"
Cohesion: 0.18
Nodes (15): formatInr(), MethodOption, OpenDoc, PartyOption, PaymentsInner(), handleReverse(), handleSave(), loadAll() (+7 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.07
Nodes (26): allocationInputSchema, cancelReasonSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema (+18 more)

### Community 7 - "react"
Cohesion: 0.17
Nodes (17): authButton, AuthError(), authInput, PasswordField(), PasswordProps, AuthLayout(), ForgotPasswordForm(), run() (+9 more)

### Community 8 - "m2.ts"
Cohesion: 0.09
Nodes (21): CreateCustomerInput, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, optionalGstin, optionalStateCode, partyBaseSchema (+13 more)

### Community 9 - "api/package.json"
Cohesion: 0.11
Nodes (19): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cookie-parser@^1.4.8, @types/cors@^2.8.17, @types/express@^5.0.0, @types/node@^22.13.10 (+11 more)

### Community 10 - "api/package.json"
Cohesion: 0.25
Nodes (7): createCustomerSchema, updateCustomerSchema, updateProductSchema, updateSupplierSchema, updateTaxRateSchema, updateExpenseSchema, updateSalesInvoiceSchema

### Community 11 - "PartyDirectoryInner"
Cohesion: 0.32
Nodes (9): formatInr(), ReportsInner(), buildReportPath(), loadReport(), ReportsPanel(), ReportTab, localDate(), localMonthStart() (+1 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.13
Nodes (17): arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING, Entry, field, Magnet() (+9 more)

### Community 13 - "api/package.json"
Cohesion: 0.15
Nodes (12): cookie-parser@^1.4.7, @erp/shared@*, jose@^6.3.1, nodemailer@^11.1.0, @erp/shared, name, private, type (+4 more)

### Community 14 - "fields.ts"
Cohesion: 0.36
Nodes (8): day(), hasDecimals(), inOrder(), isRealDay(), money(), optionalDay, positiveMoney(), quantity()

### Community 15 - "apiFetch"
Cohesion: 0.19
Nodes (18): SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SimpleMasterCard(), handleAdd(), handleArchiveToggle() (+10 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, argon2@^0.43.0, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, express-rate-limit@^8.7.6, @fontsource/noto-sans-devanagari@^5.3.2, @fontsource/noto-sans-gujarati@^5.3.1 (+11 more)

### Community 19 - "PurchasesPanel.tsx"
Cohesion: 0.15
Nodes (14): formatInr(), GoodsReceiptRow, PoLine, PoRow, ProductOption, PurchasesInner(), changeSort(), handleConfirmReceipt() (+6 more)

### Community 20 - "package.json"
Cohesion: 0.08
Nodes (23): devDependencies, @playwright/test@^1.66.1, name, overrides, @prisma/config, svgo, deepmerge-ts, effect (+15 more)

### Community 21 - "shared/package.json"
Cohesion: 0.13
Nodes (16): dependencies, zod@^4.6.7, devDependencies, typescript@^5.8.2, exports, typescript, zod, main (+8 more)

### Community 22 - "ProductsPanel.tsx"
Cohesion: 0.15
Nodes (14): formatInr(), MasterItem, ProductRow, ProductsInner(), changeSort(), handleSave(), handleToggleArchive(), loadMasters() (+6 more)

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "ExpensesPanel.tsx"
Cohesion: 0.19
Nodes (10): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption (+2 more)

### Community 25 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, db:backup, db:restore, db:setup, dev, mail:check, make-super-admin (+5 more)

### Community 26 - "DotField.tsx"
Cohesion: 0.19
Nodes (16): buildDots(), chroma(), clamp(), compile(), DotField(), DotFieldProps, lensReach(), link() (+8 more)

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
Cohesion: 0.15
Nodes (12): 1. Signing In & Roles, 2. Initial Configuration (`/settings`), 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`), 4. Products & Inventory (`/products`, `/inventory`), 5. Purchases & Receiving (`/purchases`), 6. Sales, GST Invoicing & Credit Notes (`/sales`), 7. Payments, Expenses & Reports (`/payments`, `/expenses`, `/reports`), 8. Help, Appearance & Your Session (+4 more)

### Community 31 - "demo-data.mjs"
Cohesion: 0.31
Nodes (7): call(), customers, daysAgo(), invoice(), post(), products, suppliers

### Community 32 - "PartyDirectoryPanel.tsx"
Cohesion: 0.11
Nodes (14): EMPTY_FORM, InnerProps, PartyDirectoryPanel(), PartyFormState, PartyLedgerData, PartyRow, BusinessSettingsData, SequenceRow (+6 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 34 - "partial.ts"
Cohesion: 0.20
Nodes (8): Changes to know about, Dependency audit, 24 December 2026, Not covered, Why Prisma was not upgraded, Why the Astro advisories did not apply, partialForUpdate(), UpdateShape, WithoutDefault

### Community 35 - "Card"
Cohesion: 0.15
Nodes (17): Card(), DashboardInner(), DashboardOverview(), DashboardSummary, formatInr(), KpiCard(), Money(), clamp() (+9 more)

### Community 36 - "prisma.ts"
Cohesion: 0.13
Nodes (18): AuditInput, executeIdempotent(), LockableTable, lockRows(), globalForPrisma, line, prisma, allocateNextNumber() (+10 more)

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.17
Nodes (11): Architecture, Database Backup & Restore, Default Seeded Accounts, Google Sign-In (Firebase, optional), Hosting Notes, Khatavo (MVP), Local Development Setup, Password Reset Codes (free with Gmail) (+3 more)

### Community 38 - "pdf.ts"
Cohesion: 0.15
Nodes (21): COLUMNS, fmtDate(), InvoicePdfData, money(), rupees(), streamInvoicePdf(), heading(), Doc (+13 more)

### Community 39 - "PERMISSIONS"
Cohesion: 0.12
Nodes (20): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), productStock(), rupees() (+12 more)

### Community 40 - "schemas/auth.ts"
Cohesion: 0.06
Nodes (48): env, envSchema, optionalText, SESSION_COOKIE_NAME, UnauthorizedError, firebaseWebConfig, googleKeys, verifyGoogleSignIn() (+40 more)

### Community 41 - "parties.ts"
Cohesion: 0.19
Nodes (10): recordAuditEvent(), ConflictError, replay(), Direction, readSort(), registerSimpleMasterRoutes(), createPartyRouter(), PartyRecord (+2 more)

### Community 42 - "Milestone M8 — Test & Technical Acceptance Report"
Cohesion: 0.50
Nodes (3): Milestone M8 — Test & Technical Acceptance Report, Still Open Before Handover, Technical Acceptance Checklist Status

### Community 43 - "fixedPoint.ts"
Cohesion: 0.08
Nodes (30): mongodb@^8.0.0, lines(), main(), SKIP, check(), Line, main(), read() (+22 more)

### Community 44 - "SalesInner"
Cohesion: 0.13
Nodes (15): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), changeSort() (+7 more)

### Community 46 - "middleware/auth.ts"
Cohesion: 0.23
Nodes (8): ForbiddenError, AuthContext, Express, Request, requirePermission(), responses, sessions, requireLevel()

### Community 47 - "GradientText.tsx"
Cohesion: 0.29
Nodes (7): ANGLES, clamp(), GradientText(), GradientTextProps, Settings, Variant, VARIANTS

### Community 48 - "lib/api.ts"
Cohesion: 0.24
Nodes (8): Intent, GREETING, Message, explain(), ApiErrorBody, ApiSuccess, AssistantReply, PaginationMeta

### Community 51 - "app.ts"
Cohesion: 0.07
Nodes (38): main(), ensureFullAccessRole(), SUPER_ADMIN_DESCRIPTION, seedDatabase(), createApp(), clearCaches(), createCache(), generation (+30 more)

### Community 52 - "Aurora.tsx"
Cohesion: 0.31
Nodes (9): Aurora(), AuroraProps, clamp(), compile(), link(), Program, Settings, toOklch() (+1 more)

### Community 53 - "useDarkMode"
Cohesion: 0.42
Nodes (6): AppBackground(), ThemeToggle(), isDarkNow(), setDarkMode(), THEME_KEY, useDarkMode()

### Community 54 - "GoogleSignIn.tsx"
Cohesion: 0.28
Nodes (7): CANCELLED, FirebaseWebConfig, GoogleSignIn(), signIn(), MESSAGES, Props, firebase

### Community 56 - "InventoryPanel.tsx"
Cohesion: 0.31
Nodes (7): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption

### Community 57 - "PartyDirectoryInner"
Cohesion: 0.31
Nodes (6): formatInr(), PartyDirectoryInner(), changeSort(), handleSave(), handleToggleArchive(), loadRows()

### Community 58 - "ApiClientError"
Cohesion: 0.32
Nodes (4): AuditLogsInner(), AuditLogsPanel(), AuditRow, ApiClientError

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 456 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `web/package.json`, `AppShell.tsx`, `PaymentsPanel.tsx`, `PartyDirectoryInner`, `Magnet.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `DotField.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `Card`, `SalesInner`, `GradientText.tsx`, `lib/api.ts`, `Aurora.tsx`, `useDarkMode`, `GoogleSignIn.tsx`, `InventoryPanel.tsx`, `ApiClientError`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `PERMISSIONS` connect `PERMISSIONS` to `src/index.ts`, `AppShell.tsx`, `PaymentsPanel.tsx`, `PartyDirectoryInner`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `ExpensesPanel.tsx`, `PartyDirectoryPanel.tsx`, `Card`, `prisma.ts`, `schemas/auth.ts`, `SalesInner`, `middleware/auth.ts`, `app.ts`, `InventoryPanel.tsx`, `ApiClientError`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `sales.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10887096774193548 - nodes in this community are weakly interconnected._
- **Why does `express` connect `src/index.ts` to `sales.ts`, `api/package.json`, `dependencies`, `prisma.ts`, `pdf.ts`, `PERMISSIONS`, `schemas/auth.ts`, `parties.ts`, `middleware/auth.ts`, `app.ts`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0773109243697479 - nodes in this community are weakly interconnected._