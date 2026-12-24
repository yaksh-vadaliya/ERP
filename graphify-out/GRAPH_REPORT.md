# Graph Report - ERP  (2026-12-24)

## Corpus Check
- 167 files · ~87,676 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 8, .prisma 1)

## Summary
- 1136 nodes · 2550 edges · 57 communities (49 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ed915a43`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- src/index.ts
- make-super-admin.ts
- web/package.json
- Aurora.tsx
- PaymentsPanel.tsx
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
- resetCode.ts
- env.ts
- AppShell.tsx
- AGENTS.md
- CLAUDE.md
- app.ts
- LedgerDemo
- decimal.js
- @types/supertest@^6.0.2
- LICENSE.md
- typescript@^5.8.2

## God Nodes (most connected - your core abstractions)
1. `apiFetch()` - 57 edges
2. `AppShell()` - 38 edges
3. `express` - 36 edges
4. `react` - 33 edges
5. `Card()` - 30 edges
6. `prisma` - 29 edges
7. `AppError` - 27 edges
8. `@prisma/client` - 23 edges
9. `Writing()` - 22 edges
10. `vitest` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Changes to know about` --references--> `partialForUpdate()`  [INFERRED]
  docs/DEPENDENCY_AUDIT.md → packages/shared/src/schemas/partial.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `Intent` --references--> `AssistantReply`  [EXTRACTED]
  apps/api/src/lib/assistant.ts → packages/shared/src/types/api.ts
- `Message` --references--> `AssistantReply`  [EXTRACTED]
  apps/web/src/components/AssistantWidget.tsx → packages/shared/src/types/api.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts

## Import Cycles
- None detected.

## Communities (57 total, 8 thin omitted)

### Community 0 - "src/index.ts"
Cohesion: 0.06
Nodes (98): answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), productStock(), rupees() (+90 more)

### Community 1 - "make-super-admin.ts"
Cohesion: 0.27
Nodes (7): main(), ensureFullAccessRole(), SUPER_ADMIN_DESCRIPTION, DEFAULT_STAFF_PERMISSIONS, PERMISSION_CATALOG, PermissionDefinition, SUPER_ADMIN_ROLE

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (35): dependencies, astro@^7.5.3, @astrojs/react@^7.1.11, @erp/shared@*, firebase@^13.5.1, @fontsource/rozha-one@^5.3.1, react@^19.0.0, react-dom@^19.0.0 (+27 more)

### Community 3 - "Aurora.tsx"
Cohesion: 0.15
Nodes (18): AuthLayout(), ENTRIES, LedgerPreview(), rupees(), Aurora(), AuroraProps, clamp(), compile() (+10 more)

### Community 4 - "PaymentsPanel.tsx"
Cohesion: 0.18
Nodes (15): formatInr(), MethodOption, OpenDoc, PartyOption, PaymentsInner(), handleReverse(), handleSave(), loadAll() (+7 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.08
Nodes (25): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+17 more)

### Community 7 - "react"
Cohesion: 0.09
Nodes (29): authButton, AuthError(), authInput, PasswordField(), PasswordProps, ForgotPasswordForm(), run(), savePassword() (+21 more)

### Community 8 - "m2.ts"
Cohesion: 0.10
Nodes (19): CreateCustomerInput, CreateProductInput, createProductSchema, CreateSupplierInput, createSupplierSchema, INDIAN_STATES, optionalGstin, optionalStateCode (+11 more)

### Community 9 - "api/package.json"
Cohesion: 0.11
Nodes (19): devDependencies, prisma@^6.6.0, supertest@^7.1.0, tsx@^4.19.3, @types/cookie-parser@^1.4.8, @types/cors@^2.8.17, @types/express@^5.0.0, @types/node@^22.13.10 (+11 more)

### Community 10 - "api/package.json"
Cohesion: 0.25
Nodes (7): createCustomerSchema, updateCustomerSchema, updateProductSchema, updateSupplierSchema, updateTaxRateSchema, updateExpenseSchema, updateSalesInvoiceSchema

### Community 11 - "schemas/auth.ts"
Cohesion: 0.12
Nodes (15): CreateRoleInput, createRoleSchema, CreateUserInput, createUserSchema, firebaseSignInSchema, LoginInput, PasswordResetConfirmInput, passwordResetConfirmSchema (+7 more)

### Community 12 - "Magnet.tsx"
Cohesion: 0.11
Nodes (21): AssistantWidget(), GREETING, Message, arbitrate(), attach(), onLeave(), onPointerMove(), DEFAULT_SPRING (+13 more)

### Community 13 - "api/package.json"
Cohesion: 0.15
Nodes (12): @erp/shared@*, @fontsource/noto-sans-devanagari@^5.3.2, helmet@^8.1.0, @vercel/functions@^3.13.0, @erp/shared, name, private, type (+4 more)

### Community 14 - "fields.ts"
Cohesion: 0.43
Nodes (7): day(), hasDecimals(), isRealDay(), money(), optionalDay, positiveMoney(), quantity()

### Community 15 - "apiFetch"
Cohesion: 0.13
Nodes (22): BusinessSettingsData, SequenceRow, SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SettingsPanel() (+14 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, argon2@^0.43.0, cookie-parser@^1.4.7, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, @fontsource/noto-sans-gujarati@^5.3.1, jose@^6.3.1 (+11 more)

### Community 19 - "PurchasesPanel.tsx"
Cohesion: 0.09
Nodes (26): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption (+18 more)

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
Cohesion: 0.19
Nodes (5): express-rate-limit@^8.7.6, inBackground(), DatabaseStore, limiter(), express-rate-limit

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
Cohesion: 0.12
Nodes (13): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), changeSort(), handleSave(), handleToggleArchive(), loadRows() (+5 more)

### Community 33 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, baseUrl, jsx, jsxImportSource, extends, include, astro/tsconfigs/strict

### Community 34 - "partial.ts"
Cohesion: 0.20
Nodes (8): Changes to know about, Dependency audit, 24 December 2026, Not covered, Why Prisma was not upgraded, Why the Astro advisories did not apply, partialForUpdate(), UpdateShape, WithoutDefault

### Community 35 - "react"
Cohesion: 0.11
Nodes (25): DashboardInner(), DashboardOverview(), DashboardSummary, formatInr(), KpiCard(), Money(), clamp(), falloff() (+17 more)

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
Cohesion: 0.17
Nodes (16): verifyPassword(), generateOpaqueToken(), hashOpaqueToken(), account(), address(), limitFailures, limitPasswordReset, limitSignIn (+8 more)

### Community 41 - "middleware/auth.ts"
Cohesion: 0.20
Nodes (11): SESSION_COOKIE_NAME, Intent, AuthContext, authenticate(), Express, Request, respondFromCache(), responses (+3 more)

### Community 42 - "Milestone M8 — Test & Technical Acceptance Report"
Cohesion: 0.50
Nodes (3): Milestone M8 — Test & Technical Acceptance Report, Still Open Before Handover, Technical Acceptance Checklist Status

### Community 43 - "fixedPoint.ts"
Cohesion: 0.07
Nodes (28): mongodb@^8.0.0, lines(), main(), SKIP, check(), Line, main(), read() (+20 more)

### Community 44 - "SalesInner"
Cohesion: 0.13
Nodes (15): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), changeSort() (+7 more)

### Community 46 - "resetCode.ts"
Cohesion: 0.31
Nodes (7): checkMail(), local, mailEnabled, sendResetCode(), checkResetCode(), hashCode(), issueResetCode()

### Community 47 - "env.ts"
Cohesion: 0.24
Nodes (7): env, envSchema, optionalText, UnauthorizedError, firebaseWebConfig, googleKeys, verifyGoogleSignIn()

### Community 48 - "AppShell.tsx"
Cohesion: 0.09
Nodes (25): AppShell(), handleLogout(), AppShellProps, NAV_ITEMS, NavItem, AuditLogsInner(), AuditLogsPanel(), AuditRow (+17 more)

### Community 51 - "app.ts"
Cohesion: 0.08
Nodes (38): seedDatabase(), createApp(), clearCaches(), createCache(), generation, invalidateOnWrite(), Kind, stores (+30 more)

### Community 52 - "LedgerDemo"
Cohesion: 0.39
Nodes (8): Entry, LedgerDemo(), pay(), receive(), sell(), write(), rupees(), START

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 464 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `web/package.json`, `Aurora.tsx`, `PaymentsPanel.tsx`, `Magnet.tsx`, `apiFetch`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `GradientText.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SalesInner`, `AppShell.tsx`, `LedgerDemo`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05513934671860953 - nodes in this community are weakly interconnected._
- **Why does `express` connect `src/index.ts` to `api/package.json`, `dependencies`, `pdf.ts`, `v1/auth.ts`, `middleware/auth.ts`, `app.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07357357357357357 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `PaymentsPanel.tsx`, `react`, `Magnet.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SalesInner`, `AppShell.tsx`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._