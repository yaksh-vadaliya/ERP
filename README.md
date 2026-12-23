# Khatavo (MVP)

Browser-based ERP application for managing customers, suppliers, products, inventory, purchases, GST sales invoicing, payments, ledgers, expenses, and operational reports.

## Architecture
- **Frontend (`apps/web`)**: Astro 5 + React 19 + TypeScript + Tailwind CSS
- **Backend (`apps/api`)**: Node.js + Express + TypeScript + Prisma + MongoDB + Argon2id + PDFKit
- **Shared (`packages/shared`)**: Canonical RBAC permission keys, Zod validation schemas, Indian GST state codes, and shared TypeScript API types

## Local Development Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Get a MongoDB database** (it must be a replica set):
   - Via Docker: `docker compose up -d`
   - Or a MongoDB Atlas cluster. Save its address with `./scripts/set-database-url.sh`
3. **Configure environment (`apps/api/.env`):**
   Copy [.env.example](.env.example) to `apps/api/.env` and verify `DATABASE_URL`, `SESSION_SECRET`, and `CORS_ORIGIN`.
4. **Set up & seed database:**
   ```bash
   npm run build --workspace=@erp/shared
   npm run db:setup --workspace=@erp/api
   npm run prisma:seed --workspace=@erp/api
   ```
5. **Start local servers:**
   ```bash
   npm run dev:api   # http://localhost:4000/api/v1
   npm run dev:web   # http://localhost:4321
   ```

### Default Seeded Accounts
- **Admin:** `admin@erp.local` / `Admin@12345`
- **Staff:** `staff@erp.local` / `Staff@12345`

## Quality & Testing Commands
```bash
npm run typecheck
npm run build
npm test        # Vitest unit + Supertest API/DB integration tests (set TEST_DATABASE_URL to a throwaway database)
npm run test:e2e # Playwright Chromium browser E2E tests (requires dev:api and dev:web running)
```

## Production Deployment (HTTPS with Caddy)
1. Provision a server with Docker & Docker Compose and point your DNS `A` record to it.
2. Export `ERP_DOMAIN`, `DATABASE_URL`, and a 32+ char `SESSION_SECRET`.
3. Launch the production stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. First deployment only, create the administrator and the default masters. Export `SEED_ADMIN_EMAIL` and a strong `SEED_ADMIN_PASSWORD` before step 3, then run:
   ```bash
   docker compose -f docker-compose.prod.yml exec api npx tsx apps/api/prisma/seed.ts
   ```
   Caddy automatically provisions TLS/HTTPS certificates and routes `/api/*` to the Express API and all other traffic to the static Astro web build.

## Google Sign-In (Firebase, optional)

Firebase confirms who someone is. The ERP still decides who may enter and what they can do, so only people already listed under **Users & Roles** can sign in, matched by email. Password sign-in keeps working.

1. In the [Firebase console](https://console.firebase.google.com), create a project on the free Spark plan and add a **Web app**.
2. Under **Authentication > Sign-in method**, enable **Google**.
3. Under **Authentication > Settings > Authorized domains**, add `localhost` for development and your real domain for production.
4. Put the web app's `projectId` and `apiKey` in `apps/api/.env` as `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY`, then restart the API. Neither is a secret, and no service account key is needed.

## Database Backup & Restore
```bash
chmod +x scripts/backup-db.sh scripts/restore-db.sh
export DATABASE_URL="mongodb+srv://..."   # needs the MongoDB Database Tools
./scripts/backup-db.sh ./backups
./scripts/restore-db.sh ./backups/erp_mvp_YYYYMMDD_HHMMSS.archive.gz
```
