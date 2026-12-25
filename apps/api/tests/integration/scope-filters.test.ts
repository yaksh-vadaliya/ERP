import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe.skipIf(!process.env.DATABASE_URL)('Scope: report filters, notes and overdue invoices', () => {
  let admin: ReturnType<typeof request.agent>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  const ids: Record<string, string> = {};
  const post = async (path: string, body: object, status = 201) =>
    (await admin.post(`/api/v1${path}`).set('Idempotency-Key', randomUUID()).send(body).expect(status)).body.data;
  const get = async (path: string) => (await admin.get(`/api/v1${path}`).expect(200)).body.data;
  const day = '2021-03-10';

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    const [email, password] = [`filters-${randomUUID()}@example.com`, `Aa1!${randomUUID()}`];
    const role = await prisma.role.findFirstOrThrow({ where: { name: 'ADMIN' } });
    await prisma.user.create({ data: { email, fullName: 'Filters', roleId: role.id, passwordHash: await hashPassword(password) } });
    admin = request.agent(createApp());
    await admin.post('/api/v1/auth/login').send({ email, password }).expect(200);

    const run = randomUUID().slice(0, 8);
    const [category, unit, taxRate, method] = await Promise.all([
      prisma.category.findFirstOrThrow(), prisma.unitOfMeasure.findFirstOrThrow(),
      prisma.taxRate.findFirstOrThrow(), prisma.paymentMethod.findFirstOrThrow(),
    ]);
    ids.method = method.id;
    ids.customer = (await post('/customers', { name: `Filter customer ${run}` })).id;
    ids.supplier = (await post('/suppliers', { name: `Filter supplier ${run}` })).id;
    ids.otherSupplier = (await post('/suppliers', { name: `Other supplier ${run}` })).id;
    ids.product = (await post('/products', {
      sku: `FLT-${run}`, name: 'Filter product', categoryId: category.id, unitId: unit.id, taxRateId: taxRate.id,
      purchaseCost: 10, sellingPrice: 100, reorderLevel: 1,
    })).id;
    await post('/inventory/adjustments', { productId: ids.product, movementType: 'MANUAL_ADJUSTMENT', quantityDelta: 50, reason: 'Test stock' });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const invoice = async (dueDate: string, notes = '') => {
    const draft = await post('/sales/invoices', {
      customerId: ids.customer, invoiceDate: day, dueDate, notes,
      lines: [{ productId: ids.product, quantity: 1, unitPrice: 100, discountAmount: 0, taxRatePercent: 0 }],
    });
    return post(`/sales/invoices/${draft.id}/finalize`, {}, 200);
  };

  it('filters the sales report by invoice status, including overdue', async () => {
    const open = await invoice('2099-01-01', 'Deliver to the back gate');
    const late = await invoice(day);
    const paid = await invoice('2099-01-01');
    await post('/payments/receipts', {
      customerId: ids.customer, receiptDate: day, amount: paid.grandTotal, paymentMethodId: ids.method, notes: 'Paid at the counter',
      allocations: [{ documentId: paid.id, allocatedAmount: paid.grandTotal }],
    });
    const listed = async (status: string) => {
      const { rows } = await get(`/reports/sales?from=${day}&to=${day}&status=${status}`);
      return [open, late, paid].map((i) => rows.some((r: { id: string }) => r.id === i.id));
    };
    expect(await listed('')).toEqual([true, true, true]);
    expect(await listed('ISSUED')).toEqual([true, true, false]);
    expect(await listed('PAID')).toEqual([false, false, true]);
    expect(await listed('OVERDUE')).toEqual([false, true, false]);

    expect((await get(`/sales/invoices/${open.id}`)).notes).toBe('Deliver to the back gate');
    const receipts = await get(`/payments/receipts?customerId=${ids.customer}`);
    expect(receipts).toHaveLength(1);
    expect(receipts[0].notes).toBe('Paid at the counter');
  });

  it('subtracts credit notes from sales, the same way everywhere', async () => {
    const sales = async () => {
      const [{ kpis }, { totals }] = await Promise.all([get(`/dashboard/summary?from=${day}&to=${day}`), get(`/reports/sales?from=${day}&to=${day}`)]);
      expect([totals.netSales, totals.creditedAmount]).toEqual([kpis.salesTotal, kpis.salesCredited]);
      return kpis.salesTotal as number;
    };
    const before = await sales();
    const made = await invoice('2099-01-01');
    expect((await sales()) - before).toBeCloseTo(100, 2);
    await post('/sales/credit-notes', { salesInvoiceId: made.id, issueDate: '2021-04-20', reason: 'Returned', restockItems: true, lines: [{ invoiceLineId: made.lines?.[0]?.id ?? (await get(`/sales/invoices/${made.id}`)).lines[0].id, quantity: 0.4 }] });
    expect((await sales()) - before).toBeCloseTo(60, 2);
    const csv = (await admin.get(`/api/v1/reports/sales?from=${day}&to=${day}&format=csv`).expect(200)).text.split('\r\n').map((l) => l.split(','));
    const column = csv[0]!.indexOf('Net Sales');
    expect(csv.slice(1).reduce((sum, cells) => sum + Number(cells[column]), 0)).toBeCloseTo(await sales(), 2);
  });

  it('filters the purchase report and goods receipts by supplier', async () => {
    for (const supplierId of [ids.supplier, ids.otherSupplier]) {
      const po = await post('/purchases/orders', {
        supplierId, orderDate: day, status: 'ORDERED',
        lines: [{ productId: ids.product, orderedQty: 2, unitCost: 10, discountAmount: 0, taxRatePercent: 0 }],
      });
      await post('/purchases/receipts', {
        supplierId, purchaseOrderId: po.id, receiptDate: day,
        lines: [{ purchaseOrderLineId: po.lines[0].id, productId: ids.product, receivedQty: 2, unitCost: 10, taxRatePercent: 0 }],
      });
    }
    const report = await get(`/reports/purchases?from=${day}&to=${day}&supplierId=${ids.supplier}`);
    expect(report.totals).toMatchObject({ count: 1, grandTotal: 20 });
    expect(await get(`/purchases/receipts?supplierId=${ids.supplier}`)).toHaveLength(1);
  });

  it('filters the expense report by category and totals each category', async () => {
    const [a, b] = await prisma.expenseCategory.findMany({ take: 2 });
    const date = `2032-01-${String(1 + Math.floor(Math.random() * 28)).padStart(2, '0')}`;
    for (const [category, amount] of [[a!, 10], [a!, 15.5], [b!, 99]] as const) {
      await post('/expenses', { expenseDate: date, categoryId: category.id, amount, paymentMethodId: ids.method, description: 'Filter test', postImmediately: true });
    }
    const all = await get(`/reports/expenses?from=${date}&to=${date}`);
    const only = await get(`/reports/expenses?from=${date}&to=${date}&categoryId=${b!.id}`);
    expect(all.byCategory.length).toBeGreaterThanOrEqual(2);
    expect(only.byCategory).toHaveLength(1);
    expect(all.byCategory.reduce((s: number, c: { total: number }) => s + c.total, 0)).toBeCloseTo(all.totals.totalAmount, 2);
  });
});
