import 'dotenv/config';
import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const runDbTests = Boolean(process.env.DATABASE_URL);

describe.skipIf(!runDbTests)('M2 Settings, Masters, Parties & Products Integration Tests', () => {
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

  it('enforces RBAC on settings & masters and updates business profile + sequences', async () => {

    const staffAgent = request.agent(app);
    await staffAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_STAFF_EMAIL || 'staff@erp.local', password: process.env.SEED_STAFF_PASSWORD || 'Staff@12345' });

    const staffPatch = await staffAgent
      .patch('/api/v1/settings/business')
      .send({ businessName: 'Unauthorized Edit', defaultReorderLevel: 5 });
    expect(staffPatch.status).toBe(403);

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' });

    const updateRes = await adminAgent.patch('/api/v1/settings/business').send({
      businessName: 'Yaksh Traders Pvt Ltd',
      legalName: 'Yaksh Traders Private Limited',
      gstin: '27ABCDE1234F1Z5',
      stateCode: '27',
      address: '12 Market Road, Mumbai',
      phone: '9876543210',
      email: 'billing@yakshtraders.in',
      logoUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      invoiceFooter: 'Subject to Mumbai jurisdiction.',
      currencyCode: 'INR',
      timezone: 'Asia/Kolkata',
      defaultReorderLevel: 8,
      enableRoundOff: true,
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.businessName).toBe('Yaksh Traders Pvt Ltd');
    expect(updateRes.body.data.defaultReorderLevel).toBe(8);

    const seqListRes = await adminAgent.get('/api/v1/settings/sequences');
    const currentInvSeq = seqListRes.body.data.find((s: { docType: string }) => s.docType === 'INVOICE');
    const nextNum = Math.max(101, Number(currentInvSeq?.nextNumber ?? 101) + 1);

    const seqRes = await adminAgent.patch('/api/v1/settings/sequences/INVOICE').send({
      prefix: currentInvSeq?.prefix || 'INV-2026-',
      nextNumber: nextNum,
      padding: 4,
    });
    expect(seqRes.status).toBe(200);
    expect(seqRes.body.data.nextNumber).toBe(nextNum);
  });

  it('creates, searches, edits, and archives customers, suppliers, and products without deleting records', async () => {

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' });

    // Create customer (auto code)
    const custCreate = await adminAgent.post('/api/v1/customers').send({
      name: 'Acme Retail Store',
      phone: '9988776655',
      stateCode: '27',
      gstin: '27AAAAA0000A1Z5',
      openingBalance: 2500,
    });
    expect(custCreate.status).toBe(201);
    expect(custCreate.body.data.code).toMatch(/^CUS-/);
    const custId = custCreate.body.data.id as string;

    // Archive and filter
    const custArchive = await adminAgent.post(`/api/v1/customers/${custId}/archive`).send({ isArchived: true });
    expect(custArchive.status).toBe(200);
    expect(custArchive.body.data.isArchived).toBe(true);

    const activeList = await adminAgent.get('/api/v1/customers?status=active&search=Acme');
    expect(activeList.body.data.some((c: { id: string }) => c.id === custId)).toBe(false);

    const archivedList = await adminAgent.get('/api/v1/customers?status=archived&search=Acme');
    expect(archivedList.body.data.some((c: { id: string }) => c.id === custId)).toBe(true);

    // Restore customer
    await adminAgent.post(`/api/v1/customers/${custId}/archive`).send({ isArchived: false });

    // Create supplier
    const supCreate = await adminAgent.post('/api/v1/suppliers').send({
      name: 'Metro Wholesale',
      phone: '9112233445',
      stateCode: '24',
      openingBalance: 1200,
    });
    expect(supCreate.status).toBe(201);
    expect(supCreate.body.data.code).toMatch(/^SUP-/);

    // Masters fetch for product creation
    const [cats, units, taxes] = await Promise.all([
      adminAgent.get('/api/v1/masters/categories'),
      adminAgent.get('/api/v1/masters/units'),
      adminAgent.get('/api/v1/masters/tax-rates'),
    ]);

    const uniqueSku = `SKU-${Date.now()}`;
    const prodCreate = await adminAgent.post('/api/v1/products').send({
      sku: uniqueSku,
      name: 'Industrial Bolt M10',
      categoryId: cats.body.data[0].id,
      unitId: units.body.data[0].id,
      taxRateId: taxes.body.data[0].id,
      hsnCode: '7318',
      purchaseCost: 10,
      sellingPrice: 18,
    });
    expect(prodCreate.status).toBe(201);
    expect(prodCreate.body.data.stockStatus).toBe('OUT_OF_STOCK');
    expect(prodCreate.body.data.reorderLevel).toBe(8); // inherited from BusinessSettings

    const prodId = prodCreate.body.data.id as string;

    // Staff without products:manage gets 403
    const staffAgent = request.agent(app);
    await staffAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_STAFF_EMAIL || 'staff@erp.local', password: process.env.SEED_STAFF_PASSWORD || 'Staff@12345' });
    const staffProdCreate = await staffAgent.post('/api/v1/products').send({
      sku: `NO-${Date.now()}`,
      name: 'Blocked Product',
      categoryId: cats.body.data[0].id,
      unitId: units.body.data[0].id,
      taxRateId: taxes.body.data[0].id,
      purchaseCost: 1,
      sellingPrice: 2,
    });
    expect(staffProdCreate.status).toBe(403);

    // Archive product preserves record
    const prodArchive = await adminAgent.post(`/api/v1/products/${prodId}/archive`).send({ isArchived: true });
    expect(prodArchive.status).toBe(200);
    expect(prodArchive.body.data.isArchived).toBe(true);
  });
});
