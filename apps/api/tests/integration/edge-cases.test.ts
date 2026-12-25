import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Run with the same cache as the real app, so these tests also prove that it never shows old data.
process.env.CACHE_TTL_SECONDS = '30';

describe.skipIf(!process.env.DATABASE_URL)('Edge cases', () => {
  type Agent = ReturnType<typeof request.agent>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let app: Awaited<ReturnType<typeof import('../../src/app.js').createApp>>;
  let boss: Agent;
  const run = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const password = `Aa1!${randomUUID()}`;
  const master: Record<string, string> = {};
  let passwordHash: string;

  const signIn = async (roleId: string) => {
    const user = await prisma.user.create({ data: { email: `edge-${randomUUID()}@example.com`, fullName: 'Edge', roleId, passwordHash } });
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ email: user.email, password }).expect(200);
    return { agent, id: user.id };
  };
  const post = async (path: string, body: object = {}, status = 201) => {
    const res = await boss.post(`/api/v1${path}`).send(body);
    expect(res.status, `${path}: ${JSON.stringify(res.body)}`).toBe(status);
    return res.body.data ?? res.body.error;
  };
  const get = async (path: string) => (await boss.get(`/api/v1${path}`).expect(200)).body;
  const product = async (stock = 0, extra: object = {}) => {
    const made = await post('/products', {
      sku: `ED-${randomUUID()}`, name: `Edge ${run}`, categoryId: master.category, unitId: master.unit, taxRateId: master.tax, purchaseCost: 50, sellingPrice: 100, ...extra,
    });
    if (stock) await post('/inventory/adjustments', { productId: made.id, movementType: 'OPENING_STOCK', quantityDelta: stock, reason: 'opening' });
    return made.id as string;
  };
  const customer = async (extra: object = {}) => (await post('/customers', { name: `Edge ${run}`, ...extra })).id as string;
  const draft = async (customerId: string, productId: string, quantity: number, unitPrice = 100, taxRatePercent = 0) =>
    (await post('/sales/invoices', { customerId, invoiceDate: today, lines: [{ productId, quantity, unitPrice, taxRatePercent }] })).id as string;
  const stock = async (id: string) => (await get(`/products/${id}`)).data.currentStock as number;
  const invoice = async (id: string) => (await get(`/sales/invoices/${id}`)).data;
  const pay = (customerId: string, amount: number, allocations: Array<[string, number]>, status = 201) =>
    post('/payments/receipts', {
      customerId, receiptDate: today, amount, paymentMethodId: master.method, allocations: allocations.map(([documentId, allocatedAmount]) => ({ documentId, allocatedAmount })),
    }, status);

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    app = createApp();
    passwordHash = await hashPassword(password);
    for (const role of await prisma.role.findMany({ where: { isSystem: true } })) master[role.name] = role.id;
    master.category = (await prisma.category.findFirstOrThrow({ where: { isArchived: false } })).id;
    master.unit = (await prisma.unitOfMeasure.findFirstOrThrow({ where: { isArchived: false } })).id;
    master.tax = (await prisma.taxRate.findFirstOrThrow({ where: { isArchived: false } })).id;
    master.method = (await prisma.paymentMethod.findFirstOrThrow({ where: { isArchived: false } })).id;
    master.expense = (await prisma.expenseCategory.findFirstOrThrow({ where: { isArchived: false } })).id;
    ({ agent: boss } = await signIn(master.SUPER_ADMIN!));
  });

  afterAll(() => prisma?.$disconnect());

  it('searches for symbols as plain text', async () => {
    const name = `Pipe (10mm) [A+B] 50% ${run}`;
    await product(0, { name });
    for (const text of ['(10mm)', '[A+B]', '50%', 'pipe (10MM']) {
      const found = (await get(`/products?search=${encodeURIComponent(text)}&limit=100`)).data as Array<{ name: string }>;
      expect(found.map((p) => p.name), text).toContain(name);
    }
    expect((await get(`/products?search=${encodeURIComponent('.*')}`)).data).toEqual([]);
  });

  it('refuses impossible dates and dates in the wrong order', async () => {
    const [who, what] = [await customer(), await product()];
    const lines = [{ productId: what, quantity: 1, unitPrice: 1, taxRatePercent: 0 }];
    for (const invoiceDate of ['2026-02-30', '99999-01-01', '1899-01-01', 'yesterday', '23/12/2026']) await post('/sales/invoices', { customerId: who, invoiceDate, lines }, 400);
    expect((await post('/sales/invoices', { customerId: who, invoiceDate: '2026-12-10', dueDate: '2026-12-09', lines }, 400)).code).toBe('INVALID_DUE_DATE');
    await post('/sales/invoices', { customerId: who, invoiceDate: '2028-02-29', dueDate: '2028-02-29', lines });
  });

  it('refuses quantities and amounts that rounding would change', async () => {
    const [who, what] = [await customer(), await product(10)];
    for (const quantity of [0.0001, 1.2345, 0, -1]) await post('/sales/invoices', { customerId: who, invoiceDate: today, lines: [{ productId: what, quantity, unitPrice: 1, taxRatePercent: 0 }] }, 400);
    for (const amount of [0.001, 0, -5, 10.999]) await pay(who, amount, [], 400);
    const id = await draft(who, what, 0.125, 99.99);
    const { grandTotal, roundOff } = await invoice(id); // rounding to the rupee may be switched on
    expect(grandTotal - roundOff).toBe(12.5);
  });

  it('refuses references to records that do not exist', async () => {
    const [who, what] = [await customer(), await product()];
    const id = await draft(who, what, 1);
    const ghost = randomUUID();
    await boss.patch(`/api/v1/sales/invoices/${id}`).send({ lines: [{ productId: ghost, quantity: 1, unitPrice: 1, taxRatePercent: 0 }] }).expect(400);
    const expense = await post('/expenses', { expenseDate: today, categoryId: master.expense, amount: 5, paymentMethodId: master.method, description: 'Edge' });
    await boss.patch(`/api/v1/expenses/${expense.id}`).send({ categoryId: ghost }).expect(400);
    await boss.patch(`/api/v1/expenses/${expense.id}`).send({ paymentMethodId: ghost }).expect(400);
    await get('/expenses?limit=100');
    await get('/sales/invoices?limit=100');
  });

  it('sells no more than the stock when many people sell at once', async () => {
    const [who, what] = [await customer(), await product(5)];
    const drafts = await Promise.all(Array.from({ length: 10 }, () => draft(who, what, 1)));
    const results = await Promise.all(drafts.map((id) => boss.post(`/api/v1/sales/invoices/${id}/finalize`).then((r) => r.status)));
    expect(results.filter((s) => s === 200)).toHaveLength(5);
    expect(results.filter((s) => s === 400)).toHaveLength(5);
    expect(await stock(what)).toBe(0);
    const numbers = (await Promise.all(drafts.map(invoice))).map((i) => i.invoiceNumber).filter(Boolean);
    expect(new Set(numbers).size).toBe(5);
  });

  it('follows an invoice through part payment, full payment, reversal, credit and cancellation', async () => {
    const [who, what] = [await customer({ openingBalance: 100 }), await product(10)];
    const id = await draft(who, what, 4, 250);
    await pay(who, 10, [[id, 10]], 400); // still a draft
    await post(`/sales/invoices/${id}/finalize`, {}, 200);
    await boss.patch(`/api/v1/sales/invoices/${id}`).send({ notes: 'x' }).expect(400);
    const first = await pay(who, 400, [[id, 400]]);
    expect(await invoice(id)).toMatchObject({ status: 'PARTIALLY_PAID', balanceDue: 600 });
    await pay(who, 700, [[id, 600.01]], 400);
    await pay(await customer(), 5, [[id, 5]], 400); // someone else's invoice
    const second = await pay(who, 700, [[id, 600]]); // 100 stays as an advance
    expect(await invoice(id)).toMatchObject({ status: 'PAID', balanceDue: 0 });
    expect((await get(`/customers/${who}`)).data.outstandingBalance).toBe(0);
    await post(`/sales/invoices/${id}/cancel`, { reason: 'has payments' }, 400);

    for (const receipt of [first, second]) await post(`/payments/receipts/${receipt.id}/reverse`, { reason: 'bounced' }, 200);
    await post(`/payments/receipts/${first.id}/reverse`, { reason: 'bounced' }, 400);
    expect(await invoice(id)).toMatchObject({ status: 'ISSUED', balanceDue: 1000 });

    const line = (await invoice(id)).lines[0].id;
    const credit = (quantity: number, status = 201) => post('/sales/credit-notes', { salesInvoiceId: id, issueDate: today, reason: 'returned', restockItems: true, lines: [{ invoiceLineId: line, quantity }] }, status);
    await credit(5, 400);
    await credit(1);
    expect(await stock(what)).toBe(7);
    expect(await invoice(id)).toMatchObject({ balanceDue: 750 });
    await post(`/sales/invoices/${id}/cancel`, { reason: 'has credit' }, 400);
    await credit(3);
    expect(await invoice(id)).toMatchObject({ status: 'PAID', balanceDue: 0 });
    expect(await stock(what)).toBe(10);
    const ledger = (await get(`/customers/${who}/ledger`)).data;
    expect(ledger.entries.at(-1).runningBalance).toBe(100);
    expect(ledger.summary.outstandingBalance).toBe(100);
  });

  it('puts stock back exactly once when an invoice is cancelled twice at the same moment', async () => {
    const [who, what] = [await customer(), await product(3)];
    const id = await draft(who, what, 3);
    await post(`/sales/invoices/${id}/finalize`, {}, 200);
    const cancel = () => boss.post(`/api/v1/sales/invoices/${id}/cancel`).send({ reason: 'mistake' }).then((r) => r.status);
    expect((await Promise.all([cancel(), cancel(), cancel()])).sort()).toEqual([200, 400, 400]);
    expect(await stock(what)).toBe(3);
    await boss.get(`/api/v1/sales/invoices/${id}/pdf`).expect(200);
  });

  it('never repeats a number after the numbering settings change', async () => {
    const sequence = ((await get('/settings/sequences')).data as Array<{ docType: string; prefix: string; nextNumber: number; padding: number }>).find((s) => s.docType === 'EXPENSE')!;
    const spend = () => post('/expenses', { expenseDate: today, categoryId: master.expense, amount: 1, paymentMethodId: master.method, description: 'Edge' });
    await spend();
    const back = await boss.patch('/api/v1/settings/sequences/EXPENSE').send({ prefix: sequence.prefix, nextNumber: 1, padding: sequence.padding });
    expect(back.status).toBe(400);
    expect(back.body.error.code).toBe('NUMBER_ALREADY_USED');
    const prefix = `E${String(run).slice(-6)}-`;
    await boss.patch('/api/v1/settings/sequences/EXPENSE').send({ prefix, nextNumber: 1, padding: 3 }).expect(200);
    expect((await spend()).expenseNumber).toBe(`${prefix}001`);
  });

  it('skips a customer code that somebody typed by hand', async () => {
    const next = async () => ((await get('/settings/sequences')).data as Array<{ docType: string; prefix: string; nextNumber: number; padding: number }>).find((s) => s.docType === 'CUSTOMER')!;
    const s = await next();
    const code = `${s.prefix}${String(s.nextNumber + 1).padStart(s.padding, '0')}`;
    await customer({ code });
    const made = await Promise.all([customer(), customer(), customer()]);
    expect(new Set(made).size).toBe(3);
  });

  it('receives goods in parts, never more than ordered, and pays the supplier', async () => {
    const what = await product();
    const supplierId = (await post('/suppliers', { name: `Edge ${run}` })).id;
    const order = await post('/purchases/orders', { supplierId, orderDate: today, status: 'ORDERED', lines: [{ productId: what, orderedQty: 10, unitCost: 33.33, discountAmount: 10, taxRatePercent: 18 }] });
    const line = order.lines[0].id;
    const receive = (receivedQty: number, status = 201) =>
      post('/purchases/receipts', { purchaseOrderId: order.id, supplierId, receiptDate: today, lines: [{ purchaseOrderLineId: line, productId: what, receivedQty, unitCost: 33.33, taxRatePercent: 18 }] }, status);
    const parts = [await receive(3)];
    await post(`/purchases/orders/${order.id}/cancel`, { reason: 'too late' }, 400);
    await receive(7.001, 400);
    parts.push(await receive(3), await receive(4));
    await receive(1, 400);
    expect((await get(`/purchases/orders/${order.id}`)).data.status).toBe('RECEIVED');
    expect(await stock(what)).toBe(10);
    // Rounding each part may differ from the order by at most a paisa per part.
    expect(Math.abs(parts.reduce((sum, p) => sum + p.grandTotal, 0) - order.grandTotal)).toBeLessThanOrEqual(0.03);
    const due = parts[0].grandTotal as number;
    const bill = (allocatedAmount: number, status: number) =>
      post('/payments/supplier-payments', { supplierId, paymentDate: today, amount: due + 1, paymentMethodId: master.method, allocations: [{ documentId: parts[0].id, allocatedAmount }] }, status);
    await bill(due + 0.01, 400);
    const paid = await bill(due, 201);
    await post(`/payments/supplier-payments/${paid.id}/reverse`, { reason: 'wrong bank' }, 200);
    await bill(due, 201);
  });

  it('refuses archived customers and products, but keeps their history', async () => {
    const [who, what] = [await customer(), await product(5)];
    const id = await draft(who, what, 1);
    await post(`/products/${what}/archive`, { isArchived: true }, 200);
    await post(`/sales/invoices/${id}/finalize`, {}, 400);
    await post(`/products/${what}/archive`, { isArchived: false }, 200);
    await post(`/customers/${who}/archive`, { isArchived: true }, 200);
    await post(`/sales/invoices/${id}/finalize`, {}, 400);
    await post('/sales/invoices', { customerId: who, invoiceDate: today, lines: [{ productId: what, quantity: 1, unitPrice: 1, taxRatePercent: 0 }] }, 400);
    expect((await invoice(id)).customer.id).toBe(who);
  });

  it('locks a posted expense, whichever change comes first', async () => {
    const expense = await post('/expenses', { expenseDate: today, categoryId: master.expense, amount: 5, paymentMethodId: master.method, description: 'Edge' });
    const [edit, posted] = await Promise.all([
      boss.patch(`/api/v1/expenses/${expense.id}`).send({ amount: 9 }).then((r) => r.status),
      boss.post(`/api/v1/expenses/${expense.id}/post`).then((r) => r.status),
    ]);
    expect(posted).toBe(200);
    expect([200, 400]).toContain(edit);
    await boss.patch(`/api/v1/expenses/${expense.id}`).send({ amount: 99 }).expect(400);
    await post(`/expenses/${expense.id}/cancel`, {}, 200);
    await post(`/expenses/${expense.id}/cancel`, {}, 400);
  });

  it('applies a new role or deactivation at once, without waiting for the cache', async () => {
    const staff = await signIn(master.STAFF!);
    await staff.agent.get('/api/v1/products').expect(200);
    await staff.agent.get('/api/v1/users').expect(403);
    await boss.patch(`/api/v1/users/${staff.id}`).send({ roleId: master.ADMIN }).expect(200);
    await staff.agent.get('/api/v1/users').expect(200);
    await boss.patch(`/api/v1/users/${staff.id}`).send({ roleId: master.STAFF }).expect(200);
    await staff.agent.get('/api/v1/users').expect(403);
    await boss.patch(`/api/v1/users/${staff.id}`).send({ isActive: false }).expect(200);
    await staff.agent.get('/api/v1/products').expect(401);
  });

  it('survives twelve people creating records at the same moment', async () => {
    const made = await Promise.all(Array.from({ length: 12 }, () => post('/customers', { name: `Rush ${run}` })));
    expect(new Set(made.map((c) => c.code)).size).toBe(12);
  });

  it('keeps every balance equal to its transactions', async () => {
    const [products, invoices, receipts] = await Promise.all([
      prisma.product.findMany({ where: { name: `Edge ${run}` }, include: { stockMovements: true } }),
      prisma.salesInvoice.findMany({ where: { customer: { name: `Edge ${run}` } }, include: { allocations: { include: { receipt: true } }, creditNotes: true, lines: true } }),
      prisma.goodsReceipt.findMany({ where: { supplier: { name: `Edge ${run}` } }, include: { paymentAllocations: { include: { payment: true } } } }),
    ]);
    const sum = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) * 1000) / 1000;
    expect(products.length).toBeGreaterThan(5);
    for (const p of products) expect(p.currentStock).toBe(sum(p.stockMovements.map((m) => m.quantityDelta)));
    for (const i of invoices) {
      expect(i.paidAmount).toBe(sum(i.allocations.filter((a) => a.receipt.status === 'POSTED').map((a) => a.allocatedAmount)));
      expect(i.creditedAmount).toBe(sum(i.creditNotes.map((c) => c.grandTotal)));
      expect(i.grandTotal).toBe(sum([...i.lines.map((l) => l.lineTotal), i.roundOff]));
    }
    for (const g of receipts) expect(g.paidAmount).toBe(sum(g.paymentAllocations.filter((a) => a.payment.status === 'POSTED').map((a) => a.allocatedAmount)));
  });
});
