# Khatavo (MVP)

**Live:** https://khatavo.vercel.app

Browser-based ERP application for managing customers, suppliers, products, inventory, purchases, GST sales invoicing, payments, ledgers, expenses, and operational reports.

## Architecture
- **Frontend (`apps/web`)**: Astro 7 + React 19 + TypeScript + Tailwind CSS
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

## Password Reset Codes (free with Gmail)

**Forgot password?** emails a 6-digit code. It works for 10 minutes and 5 tries.

1. Turn on [2-Step Verification](https://myaccount.google.com/security) for the Gmail account that will send the codes.
2. Create an [app password](https://myaccount.google.com/apppasswords) for it. Your normal Gmail password does not work here.
3. Set `MAIL_USER` (the Gmail address) and `MAIL_PASSWORD` (the app password) in `apps/api/.env`, and restart the API.
4. Run `npm run mail:check --workspace=@erp/api` to check the settings. It sends nothing.

For another email provider, also set `MAIL_HOST` and `MAIL_PORT`. Without these settings, an administrator resets passwords under **Users & Roles**.

## Super Admin

A `SUPER_ADMIN` has every permission, and other admins cannot deactivate them, change their role, reset their password or hand out the role. Make an existing user the first one with:

```bash
npm run make-super-admin --workspace=@erp/api -- person@example.com
```

After that, super admins can appoint others under **Users & Roles**.

## Google Sign-In (Firebase, optional)

Firebase confirms who someone is. The ERP still decides who may enter and what they can do, so only people already listed under **Users & Roles** can sign in, matched by email. Password sign-in keeps working.

1. In the [Firebase console](https://console.firebase.google.com), create a project on the free Spark plan and add a **Web app**.
2. Under **Authentication > Sign-in method**, enable **Google**.
3. Under **Authentication > Settings > Authorized domains**, add `localhost` for development and your real domain for production.
4. Put the web app's `projectId` and `apiKey` in `apps/api/.env` as `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY`, then restart the API. Neither is a secret, and no service account key is needed.

## Database Backup & Restore

Both commands use `DATABASE_URL` and need no extra tools.

```bash
npm run db:backup --workspace=@erp/api -- backups
npm run db:restore --workspace=@erp/api -- backups/khatavo_YYYY-MM-DD-HH-MM-SS.jsonl.gz
```

- Restore refuses to change a database that already has records. Add `--replace` to delete them first.
- To restore into a new database, run `db:setup` on it first so it has the right indexes.
- Backups contain business data and password hashes. Keep them private, and keep a copy away from the server.
- MongoDB Atlas's free tier makes no backups, so run this daily and before every upgrade. Practise a restore into a separate database from time to time.

## Hosting on Vercel

`vercel.json` publishes the website and runs the API as one function at the same address, in Mumbai (`bom1`), next to the database. If the database moves, change `regions` to match.

1. Import the GitHub repository in Vercel. Keep the settings it reads from `vercel.json`.
2. Add these under **Settings > Environment Variables**: `DATABASE_URL`, `SESSION_SECRET` (long and random), `MAIL_USER`, `MAIL_PASSWORD`, `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`. `npm run vercel:env` writes them to `.env.vercel`, ready to paste.
3. Deploy, then add the site's address in Firebase under **Authentication > Settings > Authorized domains**.
4. Atlas must allow connections from anywhere (`0.0.0.0/0`), because Vercel has no fixed address. Use a long database password.
5. After changing `schema.prisma`, run `npm run db:setup --workspace=@erp/api` against the live database.

The sample passwords in `.env.example` never work when `NODE_ENV=production`.
