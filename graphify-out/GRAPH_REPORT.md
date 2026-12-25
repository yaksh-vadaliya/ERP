# Graph Report - ERP  (2026-12-25)

## Corpus Check
- 185 files · ~98,237 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 8, .prisma 1)

## Summary
- 1244 nodes · 2923 edges · 64 communities (54 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `710a301b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- prisma.ts
- AppShell.tsx
- web/package.json
- ThemeToggle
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
- SettingsPanel.tsx
- businessSetup.ts
- Milestone M8 — Test & Technical Acceptance Report
- fixedPoint.ts
- SalesInner
- set-database-url.sh
- resetCode.ts
- react
- AppShell
- AGENTS.md
- CLAUDE.md
- app.ts
- ExpensesPanel.tsx
- GoogleSignIn.tsx
- ReportsPanel.tsx
- LICENSE.md
- SignUpForm
- v1/auth.ts
- env.ts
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
5. `PERMISSIONS` - 33 edges
6. `prisma` - 32 edges
7. `Card()` - 30 edges
8. `AppError` - 29 edges
9. `@prisma/client` - 25 edges
10. `vitest` - 25 edges

## Surprising Connections (you probably didn't know these)
- `Changes to know about` --references--> `partialForUpdate()`  [INFERRED]
  docs/DEPENDENCY_AUDIT.md → packages/shared/src/schemas/partial.ts
- `AuthContext` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/middleware/auth.ts → packages/shared/src/permissions.ts
- `PartyRouterConfig` --references--> `PermissionKey`  [EXTRACTED]
  apps/api/src/routes/v1/parties.ts → packages/shared/src/permissions.ts
- `requireUnreservedName()` --calls--> `isFullAccessRole()`  [EXTRACTED]
  apps/api/src/routes/v1/roles.ts → packages/shared/src/permissions.ts
- `requireLevel()` --calls--> `roleLevel()`  [EXTRACTED]
  apps/api/src/routes/v1/users.ts → packages/shared/src/permissions.ts

## Import Cycles
- None detected.

## Communities (64 total, 10 thin omitted)

### Community 0 - "prisma.ts"
Cohesion: 0.05
Nodes (112): main(), answerQuestion(), balanceReply(), DATA, denied, HOW_TO, howTo(), period() (+104 more)

### Community 1 - "AppShell.tsx"
Cohesion: 0.13
Nodes (18): Intent, AuthContext, PartyRouterConfig, AppShellProps, NAV_ITEMS, NavItem, AssistantWidget(), GREETING (+10 more)

### Community 2 - "web/package.json"
Cohesion: 0.08
Nodes (34): dependencies, astro@^7.5.3, @astrojs/react@^7.1.11, @erp/shared@*, @fontsource/rozha-one@^5.3.1, react@^19.0.0, react-dom@^19.0.0, tailwindcss@^4.3.5 (+26 more)

### Community 3 - "ThemeToggle"
Cohesion: 0.18
Nodes (16): LandingPage(), PARTS, QUESTIONS, Entry, LedgerDemo(), pay(), receive(), sell() (+8 more)

### Community 4 - "ExpensesPanel.tsx"
Cohesion: 0.12
Nodes (24): AlertRow, InventoryInner(), handleAdjustSubmit(), loadAll(), InventoryPanel(), MovementRow, ProductOption, PageMeta (+16 more)

### Community 5 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, module, moduleResolution, outDir, rootDir, exclude, extends, include (+17 more)

### Community 6 - "m3-m6.ts"
Cohesion: 0.08
Nodes (25): allocationInputSchema, ConfirmGoodsReceiptInput, confirmGoodsReceiptSchema, CreateCreditNoteInput, createCreditNoteSchema, CreateCustomerReceiptInput, createCustomerReceiptSchema, CreateExpenseInput (+17 more)

### Community 7 - "react"
Cohesion: 0.19
Nodes (13): authButton, AuthError(), authInput, PasswordField(), PasswordProps, ForgotPasswordForm(), run(), savePassword() (+5 more)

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
Cohesion: 0.10
Nodes (20): verifyPassword(), CreateRoleInput, createRoleSchema, CreateUserInput, createUserSchema, firebaseSignInSchema, LoginInput, loginSchema (+12 more)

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
Cohesion: 0.23
Nodes (18): Card(), SettingsInner(), handleAddTaxRate(), handleAddUnit(), handleSaveSequence(), loadAll(), SimpleMasterCard(), handleAdd() (+10 more)

### Community 16 - "mongo"
Cohesion: 0.12
Nodes (15): interval, retries, test, timeout, command, container_name, healthcheck, image (+7 more)

### Community 17 - "3. REST API Outline (`/api/v1`)"
Cohesion: 0.11
Nodes (18): 1. Entity-Relationship Diagram, 2.1 Auth, RBAC & Settings, 2.2 Master Data & Inventory, 2.3 Purchasing, 2.4 Sales & Credit Notes, 2.5 Payments & Expenses, 2.6 Critical Indexes, 2. Core Data Schema Design (MongoDB / Prisma) (+10 more)

### Community 18 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, express-rate-limit@^8.7.6, helmet@^8.1.0, jose@^6.3.1, mongodb@^8.0.0 (+10 more)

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
Cohesion: 0.11
Nodes (15): EMPTY_FORM, formatInr(), InnerProps, PartyDirectoryInner(), changeSort(), handleSave(), handleToggleArchive(), loadRows() (+7 more)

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
Cohesion: 0.13
Nodes (14): Architecture, Database Backup & Restore, Default Seeded Accounts, Google Sign-In (Firebase, optional), Hosting on Vercel, Khatavo (MVP), Local Development Setup, Moving an older database (+6 more)

### Community 38 - "pdf.ts"
Cohesion: 0.08
Nodes (30): lines(), main(), SKIP, check(), Line, main(), read(), Column (+22 more)

### Community 40 - "SettingsPanel.tsx"
Cohesion: 0.12
Nodes (22): CannotOpen(), FullPage(), LoadingScreen(), BusinessSettingsData, SequenceRow, handleLogoFile(), handleSaveBusiness(), SimpleMaster (+14 more)

### Community 41 - "businessSetup.ts"
Cohesion: 0.13
Nodes (14): CATEGORIES, EXPENSE_CATEGORIES, PAYMENT_METHODS, PREFIXES, Profile, ROLES, TAX_RATES, UNITS (+6 more)

### Community 42 - "Milestone M8 — Test & Technical Acceptance Report"
Cohesion: 0.40
Nodes (4): Coverage by Scope Section, Milestone M8 — Test & Technical Acceptance Report, Still Open Before Handover, Technical Acceptance Checklist Status

### Community 43 - "fixedPoint.ts"
Cohesion: 0.09
Nodes (25): DAY_FIELDS, decodeResult(), encodeArgs(), HUNDREDTHS, isPlainObject(), JSON_FIELDS, Leaf, literalText() (+17 more)

### Community 44 - "SalesInner"
Cohesion: 0.13
Nodes (15): CreditNoteRow, CustomerOption, formatInr(), InvoiceLineRow, InvoiceRow, ProductOption, SalesInner(), changeSort() (+7 more)

### Community 46 - "resetCode.ts"
Cohesion: 0.21
Nodes (16): checkMail(), local, mailEnabled, sendAccountExists(), sendCode(), sendResetCode(), sendSignUpCode(), checkResetCode() (+8 more)

### Community 47 - "react"
Cohesion: 0.21
Nodes (14): AuthLayout(), ENTRIES, LedgerPreview(), rupees(), Aurora(), AuroraProps, clamp(), compile() (+6 more)

### Community 48 - "AppShell"
Cohesion: 0.16
Nodes (10): AppShell(), handleLogout(), AuditLogsInner(), AuditLogsPanel(), AuditRow, Writing(), SettingsPanel(), UserRow (+2 more)

### Community 51 - "app.ts"
Cohesion: 0.06
Nodes (54): requireChosenDatabase(), addUser(), completeFullAccessRoles(), FIRST_BUSINESS, seedDatabase(), createApp(), createBusiness(), clearCaches() (+46 more)

### Community 52 - "ExpensesPanel.tsx"
Cohesion: 0.18
Nodes (10): ExpenseRow, ExpensesInner(), handleSave(), loadAll(), runAction(), ExpensesPanel(), formatInr(), MasterOption (+2 more)

### Community 53 - "GoogleSignIn.tsx"
Cohesion: 0.28
Nodes (7): firebase@^13.5.1, CANCELLED, FirebaseWebConfig, GoogleSignIn(), signIn(), MESSAGES, firebase

### Community 54 - "ReportsPanel.tsx"
Cohesion: 0.22
Nodes (13): formatInr(), label(), LABELS, Option, ReportData, ReportsInner(), buildReportPath(), loadReport() (+5 more)

### Community 56 - "SignUpForm"
Cohesion: 0.43
Nodes (5): SignUpForm(), confirm(), enter(), run(), sendCode()

### Community 57 - "v1/auth.ts"
Cohesion: 0.19
Nodes (14): UnauthorizedError, verifyGoogleSignIn(), generateOpaqueToken(), hashOpaqueToken(), authenticate(), describeAccess(), requireAccount(), authRouter (+6 more)

### Community 58 - "env.ts"
Cohesion: 0.29
Nodes (6): env, envSchema, optionalText, SESSION_COOKIE_NAME, firebaseWebConfig, googleKeys

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 494 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `AppShell.tsx`, `web/package.json`, `ThemeToggle`, `ExpensesPanel.tsx`, `react`, `Magnet.tsx`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `GradientText.tsx`, `ClickSpark.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SettingsPanel.tsx`, `SalesInner`, `AppShell`, `ExpensesPanel.tsx`, `GoogleSignIn.tsx`, `ReportsPanel.tsx`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `prisma.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05007284717429645 - nodes in this community are weakly interconnected._
- **Why does `PERMISSIONS` connect `prisma.ts` to `AppShell.tsx`, `ExpensesPanel.tsx`, `schemas/auth.ts`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SettingsPanel.tsx`, `businessSetup.ts`, `SalesInner`, `AppShell`, `app.ts`, `ExpensesPanel.tsx`, `ReportsPanel.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `AppShell.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12648221343873517 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `apiFetch` to `AppShell.tsx`, `ExpensesPanel.tsx`, `react`, `PurchasesPanel.tsx`, `ProductsPanel.tsx`, `PartyDirectoryPanel.tsx`, `react`, `SettingsPanel.tsx`, `SalesInner`, `AppShell`, `ExpensesPanel.tsx`, `GoogleSignIn.tsx`, `ReportsPanel.tsx`, `SignUpForm`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0761904761904762 - nodes in this community are weakly interconnected._