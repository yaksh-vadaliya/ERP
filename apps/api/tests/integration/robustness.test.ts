import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Thousands of requests, each crossing the network.
vi.setConfig({ testTimeout: 600_000 });

/** Sends damaged input to every endpoint. Whatever arrives, the answer must never be a server error. */
describe.skipIf(!process.env.DATABASE_URL)('Robustness against bad input', () => {
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let agent: ReturnType<typeof request.agent>;
  const ref: Record<string, string> = {};
  const run = Date.now();
  const today = new Date().toISOString().slice(0, 10);

  const bad: unknown[] = [
    null, '', 'abc', -1, 0.0001, 1e308, {}, [], { $gt: '' }, 'x'.repeat(5000), '\u0000', '2026-02-30', '99999-01-01', randomUUID(),
  ];

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    const role = await prisma.role.findFirstOrThrow({ where: { name: 'SUPER_ADMIN' } });
    const password = `Aa1!${randomUUID()}`;
    const user = await prisma.user.create({
      data: { email: `robust-${run}@example.com`, fullName: 'Robust', roleId: role.id, passwordHash: await hashPassword(password) },
    });
    agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: user.email, password }).expect(200);
    const post = async (path: string, body: object) => (await agent.post(`/api/v1${path}`).send(body).expect(201)).body.data;
    ref.category = (await prisma.category.findFirstOrThrow({ where: { isArchived: false } })).id;
    ref.unit = (await prisma.unitOfMeasure.findFirstOrThrow({ where: { isArchived: false } })).id;
    ref.tax = (await prisma.taxRate.findFirstOrThrow({ where: { isArchived: false } })).id;
    ref.method = (await prisma.paymentMethod.findFirstOrThrow({ where: { isArchived: false } })).id;
    ref.expenseCategory = (await prisma.expenseCategory.findFirstOrThrow({ where: { isArchived: false } })).id;
    ref.staff = (await prisma.role.findFirstOrThrow({ where: { name: 'STAFF' } })).id;
    ref.user = user.id;
    ref.customer = (await post('/customers', { name: `Robust ${run}` })).id;
    ref.supplier = (await post('/suppliers', { name: `Robust ${run}` })).id;
    ref.product = (await post('/products', { sku: `RB-${run}`, name: 'Robust', categoryId: ref.category, unitId: ref.unit, taxRateId: ref.tax, purchaseCost: 1, sellingPrice: 2 })).id;
    ref.invoice = (await post('/sales/invoices', bodies()['POST /sales/invoices'] as object)).id;
    ref.order = (await post('/purchases/orders', bodies()['POST /purchases/orders'] as object)).id;
    ref.expense = (await post('/expenses', bodies()['POST /expenses'] as object)).id;
  });

  afterAll(() => prisma?.$disconnect());

  function bodies(): Record<string, Record<string, unknown>> {
    const line = { productId: ref.product, quantity: 1, unitPrice: 10, discountAmount: 0, taxRatePercent: 18 };
    const poLine = { productId: ref.product, orderedQty: 1, unitCost: 10, discountAmount: 0, taxRatePercent: 18 };
    const product = { sku: `RB-${randomUUID()}`, name: 'Robust', categoryId: ref.category, unitId: ref.unit, taxRateId: ref.tax, purchaseCost: 1, sellingPrice: 2, reorderLevel: 1, hsnCode: '1', isActive: true };
    const expense = { expenseDate: today, categoryId: ref.expenseCategory, amount: 5, paymentMethodId: ref.method, reference: '', description: 'Robust' };
    const party = { name: 'Robust', code: '', phone: '', email: '', gstin: '', stateCode: '', openingBalance: 0 };
    return {
      'POST /customers': party,
      'POST /suppliers': party,
      [`PATCH /customers/${ref.customer}`]: party,
      'POST /products': product,
      [`PATCH /products/${ref.product}`]: { ...product, sku: `RB-${run}` },
      'POST /sales/invoices': { customerId: ref.customer, invoiceDate: today, dueDate: today, notes: '', lines: [line] },
      [`PATCH /sales/invoices/${ref.invoice}`]: { customerId: ref.customer, invoiceDate: today, dueDate: today, lines: [line] },
      'POST /sales/credit-notes': { salesInvoiceId: ref.invoice, issueDate: today, reason: 'robust', restockItems: true, lines: [{ invoiceLineId: randomUUID(), quantity: 1 }] },
      'POST /purchases/orders': { supplierId: ref.supplier, orderDate: today, expectedDate: today, status: 'ORDERED', lines: [poLine] },
      'POST /purchases/receipts': { supplierId: ref.supplier, receiptDate: today, lines: [{ productId: ref.product, receivedQty: 1, unitCost: 1, taxRatePercent: 0 }] },
      'POST /payments/receipts': { customerId: ref.customer, receiptDate: today, amount: 1, paymentMethodId: ref.method, allocations: [] },
      'POST /payments/supplier-payments': { supplierId: ref.supplier, paymentDate: today, amount: 1, paymentMethodId: ref.method, allocations: [] },
      'POST /expenses': expense,
      [`PATCH /expenses/${ref.expense}`]: expense,
      'POST /inventory/adjustments': { productId: ref.product, movementType: 'MANUAL_ADJUSTMENT', quantityDelta: 1, reason: 'robust' },
      'POST /masters/tax-rates': { name: `R${randomUUID()}`, ratePercent: 1, isDefault: false },
      'POST /masters/units': { name: 'Robust', symbol: randomUUID().slice(0, 12) },
      'POST /masters/categories': { name: `R${randomUUID()}` },
      'POST /users': { email: `${randomUUID()}@example.com`, fullName: 'Robust', password: 'Aa1!aaaaaa', roleId: ref.staff },
      'POST /roles': { name: `R${Date.now()}`, permissions: ['dashboard:view'] },
      'POST /assistant/ask': { question: 'sales today' },
      'POST /auth/password-reset/confirm': { email: 'x@example.com', code: '123456', newPassword: 'Aa1!aaaaaa' },
    };
  }

  async function sendAll(calls: Array<{ label: string; send: () => PromiseLike<request.Response> }>): Promise<string[]> {
    const failures: string[] = [];
    const queue = [...calls];
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        for (let call = queue.pop(); call; call = queue.pop()) {
          const res = await call.send();
          if (res.status >= 500) failures.push(`${call.label} -> ${res.status}`);
        }
      })
    );
    return failures.sort();
  }

  it('never crashes on a damaged field, missing field or wrong body', async () => {
    const calls: Parameters<typeof sendAll>[0] = [];
    for (const key of Object.keys(bodies())) {
      const [method, path] = key.split(' ') as ['POST' | 'PATCH', string];
      const add = (label: string, body: unknown) =>
        calls.push({
          label: `${method} ${path.replace(/[0-9a-f-]{36}/, ':id')} ${label}`,
          send: () => agent[method === 'POST' ? 'post' : 'patch'](`/api/v1${path}`).send(body as object),
        });
      add('(empty)', {});
      add('(list)', []);
      for (const field of Object.keys(bodies()[key]!)) {
        for (const value of bad) add(`${field}=${JSON.stringify(value)?.slice(0, 40)}`, { ...bodies()[key], [field]: value });
        const rows = bodies()[key]![field];
        if (Array.isArray(rows) && rows[0]) {
          for (const inner of Object.keys(rows[0] as object)) {
            for (const value of bad) add(`${field}.${inner}=${JSON.stringify(value)?.slice(0, 40)}`, { ...bodies()[key], [field]: [{ ...(rows[0] as object), [inner]: value }] });
          }
        }
      }
    }
    expect(await sendAll(calls)).toEqual([]);
  });

  it('never crashes on odd addresses, filters or searches', async () => {
    const lists = [
      '/customers', '/suppliers', '/products', '/sales/invoices', '/sales/credit-notes', '/purchases/orders', '/purchases/receipts', '/payments/receipts',
      '/payments/supplier-payments', '/expenses', '/inventory/movements', '/inventory/alerts', '/users', '/audit-logs', '/dashboard/summary',
      '/reports/sales', '/reports/purchases', '/reports/inventory', '/reports/balances', '/reports/expenses', '/masters/categories',
    ];
    const queries = [
      'page=0', 'page=-5', 'page=1e99', 'page=abc', 'limit=0', 'limit=1e9', 'page=999999', 'search=(', 'search=.*%2B%5B', 'search=%5C', 'search=%00', 'search=%F0%9F%98%80',
      'search[]=a', 'search[$ne]=1', 'status=NOPE', 'status[]=PAID', 'from=abc', 'from=2026-02-30', 'to=99999-99-99', 'from=2027-01-01&to=2020-01-01',
      'categoryId=x', 'supplierId=x', 'customerId=x', 'sort=__proto__', 'sort=-', 'stockStatus=NOPE', 'archived=maybe', 'format=csv', 'type=nope', 'action=(',
    ];
    const ids = ['x', '0', randomUUID(), '..%2f', '%00', '$ne'];
    const singles = ['/customers/:id', '/customers/:id/ledger', '/suppliers/:id/ledger', '/products/:id', '/sales/invoices/:id', '/sales/invoices/:id/pdf', '/purchases/orders/:id'];
    const actions = [
      '/sales/invoices/:id/finalize', '/sales/invoices/:id/cancel', '/purchases/orders/:id/order', '/purchases/orders/:id/cancel', '/payments/receipts/:id/reverse',
      '/payments/supplier-payments/:id/reverse', '/expenses/:id/post', '/expenses/:id/cancel', '/customers/:id/archive', '/products/:id/archive', '/masters/categories/:id/archive',
    ];
    const calls: Parameters<typeof sendAll>[0] = [];
    for (const path of lists) for (const q of queries) calls.push({ label: `GET ${path}?${q}`, send: () => agent.get(`/api/v1${path}?${q}`) });
    for (const id of ids) {
      for (const path of singles) calls.push({ label: `GET ${path} ${id}`, send: () => agent.get(`/api/v1${path.replace(':id', id)}`) });
      for (const path of actions) calls.push({ label: `POST ${path} ${id}`, send: () => agent.post(`/api/v1${path.replace(':id', id)}`).send({ reason: 'robust', isArchived: true }) });
      calls.push({ label: `PATCH /users ${id}`, send: () => agent.patch(`/api/v1/users/${id}`).send({ fullName: 'Robust' }) });
      calls.push({ label: `PATCH /settings/sequences ${id}`, send: () => agent.patch(`/api/v1/settings/sequences/${id}`).send({ prefix: 'X', nextNumber: 1, padding: 1 }) });
    }
    expect(await sendAll(calls)).toEqual([]);
  });

  it('leaves every list and report readable afterwards', async () => {
    const calls = [
      '/customers', '/suppliers', '/products', '/sales/invoices?limit=100', `/sales/invoices/${ref.invoice}`, '/purchases/orders?limit=100', '/purchases/receipts?limit=100', '/payments/receipts?limit=100',
      '/payments/supplier-payments?limit=100', '/expenses?limit=100', '/inventory/movements?limit=100', '/users?limit=100', '/audit-logs?limit=100', '/dashboard/summary',
      '/reports/sales', '/reports/purchases', '/reports/inventory', '/reports/balances', '/reports/balances?type=payables', '/reports/expenses', `/customers/${ref.customer}/ledger`, `/suppliers/${ref.supplier}/ledger`,
    ].map((path) => ({ label: path.replace(/[0-9a-f-]{36}/, ':id'), send: () => agent.get(`/api/v1${path}`) }));
    expect(await sendAll(calls)).toEqual([]);
  });
});
