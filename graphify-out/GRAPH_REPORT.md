# Graph Report - ERP  (2026-12-24)

## Corpus Check
- 170 files · ~89,575 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 8, .prisma 1)

## Summary
- 1152 nodes · 2587 edges · 62 communities (53 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0cc6ca74`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- v1/index.ts
- src/index.ts
- web/package.json
- Aurora.tsx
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
- PurchasesPanel.tsx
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
- v1/auth.ts
- middleware/auth.ts
- Milestone M8 — Test & Technical Acceptance Report
- fixedPoint.ts
- SalesInner
- set-database-url.sh
- prisma.ts
- env.ts
- AppShell.tsx
- AGENTS.md
- CLAUDE.md
- app.ts
- sales.ts
- decimal.js
- ReportsPanel.tsx
- LICENSE.md
- typescript@^5.8.2
- security.test.ts
- env.ts
- sequence.ts
- pdfkit
- @types/node@^22.13.10

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 58 edges
2. `AppShell()` - 38 edges
3. `express` - 36 edges
4. `react` - 33 edges
5. `Card()` - 30 edges
6. `prisma` - 29 edges
7. `AppError` - 27 edges
8. `Writing()` - 24 edges
9. `@prisma/client` - 23 edges
10. `vitest` - 23 edges

## Surprising Connections (you probably didn't know these)
- `Changes to know about` --references--> `partialForUpdate()`  [INFERRED]
  docs/DEPENDENCY_AUDIT.md → packages/shared/src/schemas/partial.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts
- `Props` --references--> `AuthenticatedUser`  [EXTRACTED]
  apps/web/src/components/GoogleSignIn.tsx → packages/shared/src/types/api.ts
- `Message` --references--> `AssistantReply`  [EXTRACTED]
  apps/web/src/components/AssistantWidget.tsx → packages/shared/src/types/api.ts

## Import Cycles
- None detected.

## Communities (62 total, 9 thin omitted)

### Community 0 - "v1/index.ts"
Cohesion: 0.10
Nodes (33): asyncHandler(), ConflictError, replay(), requireAuth(), validateBody(), assistantRouter, questionSchema, auditRouter (+25 more)

### Community 1 - "src/index.ts"
Cohesion: 0.10
Nodes (26): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), Intent, period() (+18 more)

### Community 2 - "web/package.json"
Cohesion: 0.06
Nodes (43): dependencies, astro@^7.5.3, @astrojs/react@^7.1.11, @erp/shared@*, firebase@^13.5.1, @fontsource/rozha-one@^5.3.1, react@^19.0.0, react-dom@^19.0.0 (+35 more)

### Community 3 - "Aurora.tsx"
Cohesion: 0.08
Nodes (33): AuthLayout(), ForgotPasswordForm(), run(), savePassword(), sendCode(), LandingPage(), PARTS, QUESTIONS (+25 more)

### Community 4 - "ExpensesPanel.tsx"
Cohesion: 0.08
Nodes (32): ExpenseRow, ExpensesPanel(), MasterOption, AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel() (+24 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.08
Nodes (25): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+17 more)

### Community 7 - "react"
Cohesion: 0.30
Nodes (9): authButton, AuthError(), authInput, PasswordField(), PasswordProps, LoginForm(), enter(), handleSubmit() (+1 more)

### Community 8 - "m2.ts"
Cohesion: 0.09
Nodes (22): CreateCustomerInput, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, INDIAN_STATES, optionalGstin, optionalStateCode (+14 more)

### Community 9 - "api/package.json"
Cohesion: 0.11
Nodes (19): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cookie-parser@^1.4.8, @types/cors@^2.8.17, @types/express@^5.0.0, @types/nodemailer@^8.0.2 (+11 more)

### Community 10 - "api/package.json"
Cohesion: 0.25
Nodes (7): createCustomerSchema, updateCustomerSchema, updateProductSchema, updateSupplierSchema, updateTaxRateSchema, updateExpenseSchema, updateSalesInvoiceSchema

### Community 11 - "schemas/auth.ts"
Cohesion: 0.13
Nodes (14): CreateRoleInput, CreateUserInput, createUserSchema, firebaseSignInSchema, LoginInput, PasswordResetConfirmInput, passwordResetConfirmSchema, PasswordResetRequestInput (+6 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.11
Nodes (21): AssistantWidget(), GREETING, Message, arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING (+13 more)

### Community 13 - "api/package.json"
Cohesion: 0.18
Nodes (10): @erp/shared@*, @fontsource/noto-sans-devanagari@^5.3.2, @fontsource/noto-sans-gujarati@^5.3.1, @erp/shared, name, private, type, version (+2 more)

### Community 14 - "fields.ts"
Cohesion: 0.36
Nodes (8): day(), hasDecimals(), inOrder(), isRealDay(), money(), optionalDay, positiveMoney(), quantity()

### Community 15 - "apiFetch"
Cohesion: 0.13
Nodes (21): ExpensesInner(), handleSave(), loadAll(), runAction(), formatInr(), SettingsInner(), handleAddTaxRate(), handleAddUnit() (+13 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.12
Nodes (17): dependencies, argon2@^0.43.0, cookie-parser@^1.4.7, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, helmet@^8.1.0, jose@^6.3.1 (+9 more)

### Community 19 - "PurchasesPanel.tsx"
Cohesion: 0.15
Nodes (14): formatInr(), GoodsReceiptRow, PoLine, PoRow, ProductOption, PurchasesInner(), changeSort(), handleConfirmReceipt() (+6 more)

### Community 20 - "package.json"
Cohesion: 0.07
Nodes (27): devDependencies, @playwright/test@^1.66.1, engines, node, name, overrides, @prisma/config, svgo (+19 more)

### Community 21 - "shared/package.json"
Cohesion: 0.13
Nodes (16): dependencies, zod@^4.6.7, devDependencies, typescript@^5.8.2, exports, typescript, zod, main (+8 more)

### Community 22 - "ProductsPanel.tsx"
Cohesion: 0.17
Nodes (12): formatInr(), MasterItem, ProductRow, ProductsInner(), changeSort(), handleSave(), handleToggleArchive(), loadMasters() (+4 more)

### Community 23 - "3. Core Business Workflows"
Cohesion: 0.14
Nodes (13): 1. Confirmed Scope & Discovery Decisions, 2. User Roles & Access Control (RBAC), 3.1 Inventory & Low-Stock Alerts, 3.2 Purchasing & Goods Receiving, 3.3 Sales, GST Calculation & Invoicing, 3.4 Payments, Allocations & Party Ledgers, 3.5 Expenses, 3.6 Reports & CSV Exports (+5 more)

### Community 24 - "DatabaseStore"
Cohesion: 0.16
Nodes (7): express-rate-limit@^8.7.6, @vercel/functions@^3.13.0, inBackground(), DatabaseStore, limiter(), express-rate-limit, @vercel/functions

### Community 25 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, db:backup, db:restore, db:setup, dev, mail:check, make-super-admin (+5 more)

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
Cohesion: 0.15
Nodes (12): 1. Signing In & Roles, 2. Initial Configuration (`/settings`), 3. Customers, Suppliers & Ledgers (`/customers`, `/suppliers`), 4. Products & Inventory (`/products`, `/inventory`), 5. Purchases & Receiving (`/purchases`), 6. Sales, GST Invoicing & Credit Notes (`/sales`), 7. Payments, Expenses & Reports (`/payments`, `/expenses`, `/reports`), 8. Help, Appearance & Your Session (+4 more)

### Community 31 - "demo-data.mjs"
Cohesion: 0.31
Nodes (7): call(), customers, daysAgo(), invoice(), post(), products, suppliers

### Community 32 - "PartyDirectoryPanel.tsx"
Cohesion: 0.11
Nodes (13): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), changeSort(), handleSave(), handleToggleArchive(), loadRows() (+5 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 34 - "partial.ts"
Cohesion: 0.20
Nodes (8): Changes to know about, Dependency audit, 24 December 2026, Not covered, Why Prisma was not upgraded, Why the Astro advisories did not apply, partialForUpdate(), UpdateShape, WithoutDefault

### Community 35 - "react"
Cohesion: 0.15
Nodes (16): DashboardInner(), DashboardOverview(), DashboardSummary, formatInr(), KpiCard(), Money(), clamp(), falloff() (+8 more)

### Community 36 - "vercel.json"
Cohesion: 0.17
Nodes (11): includeFiles, maxDuration, buildCommand, framework, functions, api/index.mjs, headers, outputDirectory (+3 more)

### Community 37 - "Small Business ERP (MVP)"
Cohesion: 0.17
Nodes (11): Architecture, Database Backup & Restore, Default Seeded Accounts, Google Sign-In (Firebase, optional), Hosting on Vercel, Khatavo (MVP), Local Development Setup, Password Reset Codes (free with Gmail) (+3 more)

### Community 38 - "pdf.ts"
Cohesion: 0.15
Nodes (21): COLUMNS, fmtDate(), InvoicePdfData, money(), rupees(), streamInvoicePdf(), heading(), Doc (+13 more)

### Community 40 - "v1/auth.ts"
Cohesion: 0.29
Nodes (8): account(), address(), limitFailures, limitPasswordReset, limitSignIn, SAMPLE_PASSWORDS, UserWithPermissions, withPermissions

### Community 41 - "middleware/auth.ts"
Cohesion: 0.24
Nodes (9): ForbiddenError, Express, Request, requirePermission(), responses, sessions, requireLevel(), usersRouter (+1 more)

### Community 42 - "Milestone M8 — Test & Technical Acceptance Report"
Cohesion: 0.40
Nodes (4): Coverage by Scope Section, Milestone M8 — Test & Technical Acceptance Report, Still Open Before Handover, Technical Acceptance Checklist Status

### Community 43 - "fixedPoint.ts"
Cohesion: 0.06
Nodes (34): mongodb@^8.0.0, lines(), main(), SKIP, check(), Line, main(), read() (+26 more)

### Community 44 - "SalesInner"
Cohesion: 0.12
Nodes (17): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), changeSort() (+9 more)

### Community 46 - "prisma.ts"
Cohesion: 0.18
Nodes (17): AuditInput, recordAuditEvent(), executeIdempotent(), LockableTable, lockRows(), sendResetCode(), globalForPrisma, line (+9 more)

### Community 47 - "env.ts"
Cohesion: 0.40
Nodes (4): UnauthorizedError, firebaseWebConfig, googleKeys, verifyGoogleSignIn()

### Community 48 - "AppShell.tsx"
Cohesion: 0.09
Nodes (24): AppShell(), handleLogout(), AppShellProps, NAV_ITEMS, NavItem, AuditLogsInner(), AuditLogsPanel(), AuditRow (+16 more)

### Community 51 - "app.ts"
Cohesion: 0.07
Nodes (39): main(), ensureFullAccessRole(), SUPER_ADMIN_DESCRIPTION, seedDatabase(), createApp(), clearCaches(), createCache(), generation (+31 more)

### Community 52 - "sales.ts"
Cohesion: 0.11
Nodes (21): AppError, NotFoundError, calculateLineAmounts(), computeRoundOff(), round3(), Direction, readSort(), ApplyStockInput (+13 more)

### Community 54 - "ReportsPanel.tsx"
Cohesion: 0.22
Nodes (13): formatInr(), label(), LABELS, Option, ReportData, ReportsInner(), buildReportPath(), loadReport() (+5 more)

### Community 57 - "security.test.ts"
Cohesion: 0.21
Nodes (10): verifyPassword(), generateOpaqueToken(), hashOpaqueToken(), authenticate(), respondFromCache(), buildCookieOptions(), startSession(), createRoleSchema (+2 more)

### Community 58 - "env.ts"
Cohesion: 0.24
Nodes (7): env, envSchema, optionalText, SESSION_COOKIE_NAME, checkMail(), local, mailEnabled

### Community 59 - "sequence.ts"
Cohesion: 0.60
Nodes (4): allocateNextNumber(), lowestFreeNumber(), TYPED_BY_HAND, usedNumbers()

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 477 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `web/package.json`, `Aurora.tsx`, `ExpensesPanel.tsx`, `Magnet.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `GradientText.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SalesInner`, `AppShell.tsx`, `ReportsPanel.tsx`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `v1/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10338164251207729 - nodes in this community are weakly interconnected._
- **Why does `express` connect `v1/index.ts` to `src/index.ts`, `api/package.json`, `dependencies`, `pdf.ts`, `v1/auth.ts`, `middleware/auth.ts`, `prisma.ts`, `app.ts`, `sales.ts`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0951219512195122 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `web/package.json`, `Aurora.tsx`, `ExpensesPanel.tsx`, `react`, `Magnet.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SalesInner`, `AppShell.tsx`, `ReportsPanel.tsx`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.058279370952821465 - nodes in this community are weakly interconnected._