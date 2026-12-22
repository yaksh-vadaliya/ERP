import 'dotenv/config';
import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const runDbTests = Boolean(process.env.DATABASE_URL);

describe.skipIf(!runDbTests)('M8 Security, RBAC Matrix & Performance (< 2s) Verification', () => {
  let app: Express;
  let prismaClient: typeof import('../../src/lib/prisma.js').prisma | undefined;

  beforeAll(async () => {
    if (!runDbTests) return;
    const [{ createApp }, { prisma }, { seedDatabase }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
    ]);
    app = createApp();
    prismaClient = prisma;
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
  });

  it('rejects unauthenticated requests across all protected endpoints (401)', async () => {

    const endpoints = [
      ['get', '/api/v1/auth/me'],
      ['get', '/api/v1/customers'],
      ['get', '/api/v1/suppliers'],
      ['get', '/api/v1/products'],
      ['get', '/api/v1/inventory/alerts'],
      ['get', '/api/v1/purchases/orders'],
      ['get', '/api/v1/sales/invoices'],
      ['get', '/api/v1/payments/receipts'],
      ['get', '/api/v1/expenses'],
      ['get', '/api/v1/dashboard/summary'],
      ['get', '/api/v1/reports/sales'],
      ['get', '/api/v1/settings/sequences'],
      ['get', '/api/v1/users'],
      ['get', '/api/v1/audit-logs'],
    ] as const;

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  it('enforces Staff permission boundaries across all restricted endpoints (403)', async () => {

    const staff = request.agent(app);
    await staff.post('/api/v1/auth/login').send({
      email: process.env.SEED_STAFF_EMAIL || 'staff@erp.local',
      password: process.env.SEED_STAFF_PASSWORD || 'Staff@12345',
    });

    const forbiddenChecks: Array<{ method: 'get' | 'post' | 'patch'; url: string; body?: object }> = [
      { method: 'get', url: '/api/v1/users' },
      { method: 'get', url: '/api/v1/roles' },
      { method: 'get', url: '/api/v1/audit-logs' },
      { method: 'get', url: '/api/v1/settings/sequences' },
      { method: 'patch', url: '/api/v1/settings/business', body: { businessName: 'No' } },
      { method: 'post', url: '/api/v1/masters/categories', body: { name: 'BlockedCat' } },
      { method: 'post', url: '/api/v1/inventory/adjustments', body: {} },
      { method: 'get', url: '/api/v1/reports/sales?format=csv' },
    ];

    for (const check of forbiddenChecks) {
      const reqBuilder = staff[check.method](check.url);
      const res = check.body ? await reqBuilder.send(check.body) : await reqBuilder;
      expect(res.status).toBe(403);
    }
  });

  it('responds within 2000ms SLA for all core list and dashboard endpoints', async () => {

    const admin = request.agent(app);
    await admin.post('/api/v1/auth/login').send({
      email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
    });

    const urls = [
      '/api/v1/dashboard/summary',
      '/api/v1/customers',
      '/api/v1/suppliers',
      '/api/v1/products',
      '/api/v1/inventory/alerts',
      '/api/v1/inventory/movements',
      '/api/v1/purchases/orders',
      '/api/v1/sales/invoices',
      '/api/v1/payments/receipts',
      '/api/v1/expenses',
      '/api/v1/reports/sales',
      '/api/v1/reports/inventory',
      '/api/v1/reports/balances?type=receivables',
    ];

    for (const url of urls) {
      const start = performance.now();
      const res = await admin.get(url);
      const elapsedMs = performance.now() - start;
      expect(res.status).toBe(200);
      expect(elapsedMs).toBeLessThan(2000);
    }
  });
});
