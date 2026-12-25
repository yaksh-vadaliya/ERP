import 'dotenv/config';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Guards against double posting, over-receipt, over-credit and wrong payables.
 */
describe.skipIf(!process.env.DATABASE_URL)('Posting integrity', () => {
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let admin: ReturnType<typeof request.agent>;
  const run = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  let customerId: string;
  let supplierId: string;
  let productId: string;
  let methodId: string;

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    admin = request.agent(createApp());
    await admin
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local',
        password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
      })
      .expect(200);

    const [cats, units, taxes, methods] = await Promise.all(
      ['categories', 'units', 'tax-rates', 'payment-methods'].map((m) => admin.get(`/api/v1/masters/${m}`))
    );
    methodId = methods.body.data[0].id;
    customerId = (await admin.post('/api/v1/customers').send({ name: `Integrity Customer ${run}` })).body.data.id;
    supplierId = (await admin.post('/api/v1/suppliers').send({ name: `Integrity Supplier ${run}` })).body.data.id;
    productId = (
      await admin.post('/api/v1/products').send({
        sku: `INT-${run}`,
        name: `Integrity Item ${run}`,
        categoryId: cats.body.data[0].id,
        unitId: units.body.data[0].id,
        taxRateId: taxes.body.data[0].id,
        purchaseCost: 100,
        sellingPrice: 100,
      })
    ).body.data.id;
    await admin
      .post('/api/v1/inventory/adjustments')
      .send({ productId, movementType: 'OPENING_STOCK', quantityDelta: 100, reason: 'opening' })
      .expect(201);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const stock = async () => Number((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).currentStock);

  const draft = async (quantity: number) =>
    (
      await admin.post('/api/v1/sales/invoices').send({
        customerId,
        invoiceDate: today,
        lines: [{ productId, quantity, unitPrice: 100, taxRatePercent: 0 }],
      })
    ).body.data.id as string;

  const purchaseOrder = async (discountAmount = 0) =>
    (
      await admin.post('/api/v1/purchases/orders').send({
        supplierId,
        orderDate: today,
        status: 'ORDERED',
        lines: [{ productId, orderedQty: 10, unitCost: 100, discountAmount, taxRatePercent: 0 }],
      })
    ).body.data;

  const receive = (purchaseOrderId: string | undefined, purchaseOrderLineId: string | undefined, receivedQty: number) =>
    admin.post('/api/v1/purchases/receipts').send({
      purchaseOrderId,
      supplierId,
      receiptDate: today,
      lines: [{ purchaseOrderLineId, productId, receivedQty, unitCost: 100, taxRatePercent: 0 }],
    });

  it('deducts stock once when the same draft is finalized concurrently', async () => {
    const id = await draft(5);
    const before = await stock();
    const results = await Promise.all(
      Array.from({ length: 4 }, () => admin.post(`/api/v1/sales/invoices/${id}/finalize`))
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await stock()).toBe(before - 5);
  });

  it('does not let concurrent receipts overpay an invoice', async () => {
    const id = await draft(1);
    await admin.post(`/api/v1/sales/invoices/${id}/finalize`).expect(200);
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        admin.post('/api/v1/payments/receipts').send({
          customerId,
          receiptDate: today,
          amount: 100,
          paymentMethodId: methodId,
          allocations: [{ documentId: id, allocatedAmount: 100 }],
        })
      )
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
  });

  it('rejects a credit note that repeats a line to exceed the sold quantity', async () => {
    const id = await draft(2);
    await admin.post(`/api/v1/sales/invoices/${id}/finalize`).expect(200);
    const invoiceLineId = (await admin.get(`/api/v1/sales/invoices/${id}`)).body.data.lines[0].id;
    const res = await admin.post('/api/v1/sales/credit-notes').send({
      salesInvoiceId: id,
      issueDate: today,
      reason: 'duplicate lines',
      lines: [
        { invoiceLineId, quantity: 2 },
        { invoiceLineId, quantity: 2 },
      ],
    });
    expect(res.status).toBe(400);
  });

  it('rejects receiving against a PO line without naming the PO, or a PO without its line', async () => {
    const po = await purchaseOrder();
    expect((await receive(undefined, po.lines[0].id, 1)).status).toBe(400);
    expect((await receive(po.id, undefined, 1)).status).toBe(400);
  });

  it('carries the PO line discount into the amount payable', async () => {
    const po = await purchaseOrder(100);
    const first = await receive(po.id, po.lines[0].id, 4).expect(201);
    const second = await receive(po.id, po.lines[0].id, 6).expect(201);
    expect(first.body.data.grandTotal + second.body.data.grandTotal).toBe(po.grandTotal);
  });

  it('refuses to replay an idempotency key on a different action', async () => {
    const key = `integrity-${run}`;
    const a = await draft(1);
    const b = await draft(1);
    await admin.post(`/api/v1/sales/invoices/${a}/finalize`).set('Idempotency-Key', key).expect(200);
    const res = await admin.post(`/api/v1/sales/invoices/${b}/finalize`).set('Idempotency-Key', key);
    expect(res.status).toBe(409);
  });

  it('answers bad filters and bad JSON with 400, not 500', async () => {
    expect((await admin.get('/api/v1/reports/sales?from=nonsense')).status).toBe(400);
    expect((await admin.get('/api/v1/sales/invoices?status=BOGUS')).status).toBe(400);
    const res = await admin.post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });

  it('neutralises spreadsheet formulas in CSV exports', async () => {
    await admin.post('/api/v1/customers').send({ name: `=HYPERLINK("x") ${run}` }).expect(201);
    const csv = await admin.get('/api/v1/reports/balances?type=receivables&format=csv').expect(200);
    expect(csv.text).toContain(`'=HYPERLINK`);
    expect(csv.text).not.toMatch(/(^|,)"?=HYPERLINK/m);
  });
});
