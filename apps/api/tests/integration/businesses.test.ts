import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Agent = ReturnType<typeof request.agent>;
interface Shop { agent: Agent; businessId: string; ids: Record<string, string>; email: string }

/** Two real businesses side by side. The second one tries everything it can to reach the first. */
describe.skipIf(!process.env.DATABASE_URL)('Separate businesses', () => {
  let app: Awaited<ReturnType<typeof import('../../src/app.js').createApp>>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let prismaFor: typeof import('../../src/lib/prisma.js').prismaFor;
  let hash: string;
  let a: Shop;
  let b: Shop;
  const password = `Aa1!${randomUUID()}`;
  const day = '2026-11-10';
  const secret = `Secret ${randomUUID()}`; // in every name and note of the first business

  const newAccount = async () => {
    const email = `owner-${randomUUID()}@example.com`;
    const { asSystem } = await import('../../src/lib/tenant.js');
    await asSystem(() => prisma.user.create({ data: { email, fullName: 'Owner', passwordHash: hash, businessId: null, roleId: null } }));
    const agent = request.agent(app);
    const login = await agent.post('/api/v1/auth/login').send({ email, password }).expect(200);
    return { agent, email, login: login.body.data };
  };
  const profile = (over: object = {}) => ({
    businessName: 'Test Shop', ownerName: 'Owner', phone: '9000000000', stateCode: '27', address: 'Main road, Pune', gstRegistered: false, ...over,
  });
  const post = async (agent: Agent, path: string, body: object = {}, status = 201) => {
    const res = await agent.post(`/api/v1${path}`).send(body);
    expect(res.status, `${path} ${JSON.stringify(res.body)}`).toBe(status);
    return res.body.data;
  };
  const get = async (agent: Agent, path: string) => (await agent.get(`/api/v1${path}`).expect(200)).body.data;

  /** Fills a business with one of everything. Both use the same codes on purpose. */
  async function openShop(name: string, gst: boolean): Promise<Shop> {
    const { agent, email } = await newAccount();
    const made = await post(agent, '/auth/setup-business', profile({ businessName: name, ...(gst ? { gstRegistered: true, gstin: '27ABCDE1234F1Z5' } : {}) }));
    const ids: Record<string, string> = {};
    const [categories, units, taxes, methods, expenseCategories, roles] = await Promise.all(
      ['/masters/categories', '/masters/units', '/masters/tax-rates', '/masters/payment-methods', '/masters/expense-categories', '/roles'].map((p) => get(agent, p))
    );
    Object.assign(ids, { category: categories[0].id, unit: units[0].id, tax: taxes.find((t: { ratePercent: number }) => t.ratePercent === 18).id, method: methods[0].id, expenseCategory: expenseCategories[0].id, role: roles.find((r: { name: string }) => r.name === 'STAFF').id });
    ids.customer = (await post(agent, '/customers', { code: 'C-1', name: `${name} customer`, notes: name })).id;
    ids.supplier = (await post(agent, '/suppliers', { code: 'S-1', name: `${name} supplier` })).id;
    ids.product = (await post(agent, '/products', { sku: 'SKU-1', name: `${name} product`, categoryId: ids.category, unitId: ids.unit, taxRateId: ids.tax, purchaseCost: 10, sellingPrice: 100 })).id;
    await post(agent, '/inventory/adjustments', { productId: ids.product, movementType: 'OPENING_STOCK', quantityDelta: 50, reason: name });
    const po = await post(agent, '/purchases/orders', { supplierId: ids.supplier, orderDate: day, status: 'ORDERED', notes: name, lines: [{ productId: ids.product, orderedQty: 5, unitCost: 10, taxRatePercent: 18 }] });
    Object.assign(ids, { po: po.id, poLine: po.lines[0].id });
    const line = { productId: ids.product, unitCost: 10, taxRatePercent: 0 };
    ids.receipt = (await post(agent, '/purchases/receipts', { supplierId: ids.supplier, purchaseOrderId: po.id, receiptDate: day, lines: [{ ...line, purchaseOrderLineId: ids.poLine, receivedQty: 2 }] })).id;
    const sell = { customerId: ids.customer, invoiceDate: day, notes: name, lines: [{ productId: ids.product, quantity: 2, unitPrice: 100, taxRatePercent: 18 }] };
    ids.draft = (await post(agent, '/sales/invoices', sell)).id;
    const invoice = await post(agent, '/sales/invoices', sell);
    Object.assign(ids, { invoice: invoice.id, invoiceLine: invoice.lines[0].id });
    await post(agent, `/sales/invoices/${ids.invoice}/finalize`, {}, 200);
    ids.payment = (await post(agent, '/payments/receipts', { customerId: ids.customer, receiptDate: day, amount: 50, paymentMethodId: ids.method, notes: name, allocations: [{ documentId: ids.invoice, allocatedAmount: 50 }] })).id;
    ids.supplierPayment = (await post(agent, '/payments/supplier-payments', { supplierId: ids.supplier, paymentDate: day, amount: 5, paymentMethodId: ids.method, allocations: [{ documentId: ids.receipt, allocatedAmount: 5 }] })).id;
    ids.creditNote = (await post(agent, '/sales/credit-notes', { salesInvoiceId: ids.invoice, issueDate: day, reason: name, restockItems: true, lines: [{ invoiceLineId: ids.invoiceLine, quantity: 1 }] })).id;
    ids.expense = (await post(agent, '/expenses', { expenseDate: day, categoryId: ids.expenseCategory, amount: 7, paymentMethodId: ids.method, description: name })).id;
    ids.user = (await post(agent, '/users', { email: `staff-${randomUUID()}@example.com`, fullName: `${name} staff`, password, roleId: ids.role })).id;
    ids.customRole = (await post(agent, '/roles', { name: 'CASHIER', description: name.slice(0, 200), permissions: ['sales:view'] })).id;
    return { agent, businessId: made.business.id, ids, email };
  }

  /** Every record of a business, to prove afterwards that nothing in it moved. */
  async function snapshot(shop: Shop): Promise<string> {
    const client = prismaFor(shop.businessId) as unknown as Record<string, { findMany: (args: object) => Promise<unknown[]> }>;
    const { SCOPED_MODELS } = await import('../../src/lib/scope.js');
    const all: Record<string, unknown[]> = {};
    for (const model of SCOPED_MODELS) {
      if (model === 'AuditEvent') continue;
      all[model] = await client[model[0]!.toLowerCase() + model.slice(1)]!.findMany({ orderBy: { id: 'asc' } });
    }
    return JSON.stringify(all);
  }

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    ({ prisma, prismaFor } = db);
    await seedDatabase();
    app = createApp();
    hash = await hashPassword(password);
    a = await openShop(secret, true);
    b = await openShop('Other shop', false);
  }, 120_000);

  afterAll(() => prisma?.$disconnect());

  it('asks a new person to set up first, and opens nothing else until then', async () => {
    const { agent, login } = await newAccount();
    expect(login).toMatchObject({ business: null, permissions: [] });
    expect((await agent.get('/api/v1/auth/me').expect(200)).body.data.business).toBeNull();
    for (const path of ['/customers', '/users', '/dashboard/summary', '/settings/business', '/reports/sales', '/masters/units', '/audit-logs']) {
      expect((await agent.get(`/api/v1${path}`)).body.error.code, path).toBe('SETUP_REQUIRED');
    }
    await request(app).post('/api/v1/auth/setup-business').send(profile()).expect(401);
  });

  it('checks the details, and needs a GSTIN only from a registered business', async () => {
    const { agent } = await newAccount();
    const refused = async (over: object) => (await agent.post('/api/v1/auth/setup-business').send(profile(over)).expect(400)).body.error.details[0].path;
    expect(await refused({ businessName: '' })).toBe('businessName');
    expect(await refused({ phone: '' })).toBe('phone');
    expect(await refused({ stateCode: '99' })).toBe('stateCode');
    expect(await refused({ address: '' })).toBe('address');
    expect(await refused({ gstRegistered: undefined })).toBe('gstRegistered');
    expect(await refused({ gstRegistered: true })).toBe('gstin');
    expect(await refused({ gstRegistered: true, gstin: '24ABCDE1234F1Z5' })).toBe('gstin');

    // Pressing the button twice makes one business.
    const tries = await Promise.all([1, 2, 3].map(() => agent.post('/api/v1/auth/setup-business').send(profile({ invoicePrefix: 'AB/' }))));
    expect(tries.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(tries.find((r) => r.status === 201)!.body.data).toMatchObject({ roleName: 'SUPER_ADMIN', business: { name: 'Test Shop', gstRegistered: false } });
    expect((await get(agent, '/settings/sequences')).find((s: { docType: string }) => s.docType === 'INVOICE')).toMatchObject({ prefix: 'AB/', nextNumber: 1 });
    for (const path of ['/customers', '/products', '/sales/invoices', '/payments/receipts', '/expenses']) expect(await get(agent, path), path).toEqual([]);
    expect(await get(agent, '/users')).toHaveLength(1);
  });

  it('gives each business its own codes and numbers', async () => {
    const number = async (shop: Shop) => (await get(shop.agent, `/sales/invoices/${shop.ids.invoice}`)).invoiceNumber;
    expect([await number(a), await number(b)]).toEqual(['INV-0001', 'INV-0001']);
    expect(await get(b.agent, '/products?search=SKU-1')).toHaveLength(1);
    expect((await b.agent.post('/api/v1/customers').send({ code: 'C-1', name: 'Again' })).status).toBe(409);
  });

  it('never shows one business in the lists, reports, exports or answers of another', async () => {
    const lists = [
      '/customers?status=all', '/suppliers?status=all', '/products?archived=all', '/inventory/alerts', '/inventory/movements', '/purchases/orders', '/purchases/receipts',
      '/sales/invoices', '/sales/credit-notes', '/payments/receipts', '/payments/supplier-payments', '/expenses', '/users', '/roles', '/audit-logs', '/dashboard/summary',
      '/settings/business', '/settings/sequences', '/masters/categories', '/masters/units', '/masters/tax-rates', '/masters/payment-methods', '/masters/expense-categories',
      ...['sales', 'purchases', 'inventory', 'expenses', 'balances?type=receivables', 'balances?type=payables'].flatMap((r) => [`/reports/${r}`, `/reports/${r}${r.includes('?') ? '&' : '?'}format=csv`]),
      `/customers?search=${encodeURIComponent(secret)}`, `/sales/invoices?customerId=${a.ids.customer}`, `/payments/receipts?customerId=${a.ids.customer}`,
      `/inventory/movements?productId=${a.ids.product}`, `/reports/purchases?supplierId=${a.ids.supplier}`, `/reports/expenses?categoryId=${a.ids.expenseCategory}`,
    ];
    const hidden = [secret, a.businessId, a.email, ...Object.values(a.ids)];
    for (const path of lists) {
      const res = await b.agent.get(`/api/v1${path}`);
      expect(res.status, path).toBe(200);
      const text = res.text || JSON.stringify(res.body);
      for (const value of hidden) expect(text.includes(value), `${path} shows ${value}`).toBe(false);
    }
    // The same lists do show it to its owner, so the check above means something.
    expect((await a.agent.get('/api/v1/customers')).text).toContain(secret);
    for (const question of ['low stock', 'who owes me money', 'sales this year', `stock of ${secret} product`, 'overdue invoices']) {
      const res = await b.agent.post('/api/v1/assistant/ask').send({ question, message: question });
      expect(res.text.includes(`${secret} `), question).toBe(false);
    }
  });

  it('cannot open, change, post, cancel or delete anything of another business', async () => {
    const before = await snapshot(a);
    const x = a.ids;
    const line = { productId: x.product, quantity: 1, unitPrice: 1, taxRatePercent: 0 };
    const attempts: Array<[method: 'get' | 'post' | 'patch', path: string, body?: object]> = [
      ['get', `/customers/${x.customer}`], ['get', `/customers/${x.customer}/ledger`], ['patch', `/customers/${x.customer}`, { name: 'Taken' }], ['post', `/customers/${x.customer}/archive`, { isArchived: true }],
      ['get', `/suppliers/${x.supplier}`], ['get', `/suppliers/${x.supplier}/ledger`], ['patch', `/suppliers/${x.supplier}`, { name: 'Taken' }], ['post', `/suppliers/${x.supplier}/archive`, { isArchived: true }],
      ['get', `/products/${x.product}`], ['patch', `/products/${x.product}`, { name: 'Taken' }], ['post', `/products/${x.product}/archive`, { isArchived: true }],
      ['post', '/inventory/adjustments', { productId: x.product, movementType: 'CORRECTION', quantityDelta: -5, reason: 'Taken' }],
      ['get', `/purchases/orders/${x.po}`], ['patch', `/purchases/orders/${x.po}`, { notes: 'Taken' }], ['post', `/purchases/orders/${x.po}/order`], ['post', `/purchases/orders/${x.po}/cancel`, { reason: 'Taken' }],
      ['get', `/sales/invoices/${x.invoice}`], ['get', `/sales/invoices/${x.invoice}/pdf`], ['patch', `/sales/invoices/${x.draft}`, { notes: 'Taken' }], ['post', `/sales/invoices/${x.draft}/finalize`],
      ['post', `/sales/invoices/${x.draft}/cancel`, { reason: 'Taken' }],
      ['post', '/sales/credit-notes', { salesInvoiceId: x.invoice, issueDate: day, reason: 'Taken', restockItems: true, lines: [{ invoiceLineId: x.invoiceLine, quantity: 1 }] }],
      ['post', `/payments/receipts/${x.payment}/reverse`, { reason: 'Taken' }], ['post', `/payments/supplier-payments/${x.supplierPayment}/reverse`, { reason: 'Taken' }],
      ['patch', `/expenses/${x.expense}`, { description: 'Taken' }], ['post', `/expenses/${x.expense}/post`], ['post', `/expenses/${x.expense}/cancel`, { reason: 'Taken' }],
      ['patch', `/users/${x.user}`, { password: `Bb2@${randomUUID()}` }], ['patch', `/users/${x.user}`, { isActive: false }], ['patch', `/roles/${x.customRole}`, { permissions: [] }],
      ...(['categories', 'payment-methods', 'expense-categories', 'units', 'tax-rates'] as const).flatMap((m, i): Array<['patch' | 'post', string, object]> => {
        const id = [x.category, x.method, x.expenseCategory, x.unit, x.tax][i];
        return [['patch', `/masters/${m}/${id}`, { name: 'Taken' }], ['post', `/masters/${m}/${id}/archive`, { isArchived: true }]];
      }),
      // Using the other business's records inside one's own
      ['post', '/sales/invoices', { customerId: x.customer, invoiceDate: day, lines: [{ ...line, productId: b.ids.product }] }],
      ['post', '/sales/invoices', { customerId: b.ids.customer, invoiceDate: day, lines: [line] }],
      ['patch', `/sales/invoices/${b.ids.draft}`, { customerId: x.customer }], ['patch', `/sales/invoices/${b.ids.draft}`, { lines: [line] }],
      ['post', '/purchases/orders', { supplierId: x.supplier, orderDate: day, lines: [{ productId: b.ids.product, orderedQty: 1, unitCost: 1, taxRatePercent: 0 }] }],
      ['post', '/purchases/orders', { supplierId: b.ids.supplier, orderDate: day, lines: [{ productId: x.product, orderedQty: 1, unitCost: 1, taxRatePercent: 0 }] }],
      ['post', '/purchases/receipts', { supplierId: b.ids.supplier, receiptDate: day, lines: [{ productId: x.product, receivedQty: 1, unitCost: 1, taxRatePercent: 0 }] }],
      ['post', '/purchases/receipts', { supplierId: b.ids.supplier, purchaseOrderId: x.po, receiptDate: day, lines: [{ productId: x.product, purchaseOrderLineId: x.poLine, receivedQty: 1, unitCost: 1, taxRatePercent: 0 }] }],
      ['post', '/payments/receipts', { customerId: x.customer, receiptDate: day, amount: 1, paymentMethodId: b.ids.method }],
      ['post', '/payments/receipts', { customerId: b.ids.customer, receiptDate: day, amount: 1, paymentMethodId: x.method }],
      ['post', '/payments/receipts', { customerId: b.ids.customer, receiptDate: day, amount: 1, paymentMethodId: b.ids.method, allocations: [{ documentId: x.invoice, allocatedAmount: 1 }] }],
      ['post', '/payments/supplier-payments', { supplierId: x.supplier, paymentDate: day, amount: 1, paymentMethodId: b.ids.method }],
      ['post', '/payments/supplier-payments', { supplierId: b.ids.supplier, paymentDate: day, amount: 1, paymentMethodId: b.ids.method, allocations: [{ documentId: x.receipt, allocatedAmount: 1 }] }],
      ['post', '/expenses', { expenseDate: day, categoryId: x.expenseCategory, amount: 1, paymentMethodId: b.ids.method, description: 'Taken' }],
      ['post', '/expenses', { expenseDate: day, categoryId: b.ids.expenseCategory, amount: 1, paymentMethodId: x.method, description: 'Taken' }],
      ['patch', `/expenses/${b.ids.expense}`, { categoryId: x.expenseCategory }],
      ...(['categoryId', 'unitId', 'taxRateId'] as const).flatMap((field, i): Array<['patch' | 'post', string, object]> => {
        const own = { sku: `X-${i}`, name: 'Mixed', categoryId: b.ids.category, unitId: b.ids.unit, taxRateId: b.ids.tax, purchaseCost: 1, sellingPrice: 1 };
        const other = { [field]: [x.category, x.unit, x.tax][i] };
        return [['post', '/products', { ...own, ...other }], ['patch', `/products/${b.ids.product}`, other]];
      }),
      ['post', '/users', { email: `mixed-${randomUUID()}@example.com`, fullName: 'Mixed', password, roleId: x.customRole }], ['patch', `/users/${b.ids.user}`, { roleId: x.customRole }],
    ];
    for (const [method, path, body] of attempts) {
      const res = await b.agent[method](`/api/v1${path}`).send(body);
      expect([400, 404], `${method} ${path} ${JSON.stringify(body)} gave ${res.status}`).toContain(res.status);
      expect(res.text?.includes(secret) ?? false, `${path} reveals a name`).toBe(false);
      // A refusal must be about the record, not about a mistake in this test.
      expect(res.body.error?.code, `${method} ${path} ${JSON.stringify(res.body.error?.details)}`).not.toBe('VALIDATION_ERROR');
    }
    expect(await snapshot(a)).toBe(before);
  });

  it('keeps repeated-request keys, passwords and emails apart', async () => {
    const key = randomUUID();
    const pay = (shop: Shop) => shop.agent.post('/api/v1/payments/receipts').set('Idempotency-Key', key).send({ customerId: shop.ids.customer, receiptDate: day, amount: 3, paymentMethodId: shop.ids.method });
    const [first, second] = [await pay(a), await pay(b)];
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.body.data.id).not.toBe(first.body.data.id);

    const taken = await b.agent.post('/api/v1/users').send({ email: a.email, fullName: 'Copy', password, roleId: b.ids.role });
    expect(taken.status).toBe(409);
  });

  it('answers many businesses at the same moment without mixing them up', async () => {
    const answers = await Promise.all(Array.from({ length: 40 }, (_, i) => get((i % 2 ? a : b).agent, '/customers?status=all')));
    answers.forEach((rows, i) => expect(rows.some((r: { name: string }) => r.name === `${secret} customer`)).toBe(i % 2 === 1));
  });

  it('leaves GST out for a business that is not registered', async () => {
    const plain = await get(b.agent, `/sales/invoices/${b.ids.invoice}`);
    expect(plain).toMatchObject({ gstInvoice: false, subtotal: 200, cgstTotal: 0, sgstTotal: 0, igstTotal: 0, grandTotal: 200 });
    expect((await get(b.agent, `/purchases/orders/${b.ids.po}`)).taxTotal).toBe(0);
    expect(await get(a.agent, `/sales/invoices/${a.ids.invoice}`)).toMatchObject({ gstInvoice: true, cgstTotal: 36 / 2, sgstTotal: 36 / 2, grandTotal: 236 });

    const settings = await get(b.agent, '/settings/business');
    const save = (over: object) => b.agent.patch('/api/v1/settings/business').send({ businessName: settings.businessName, stateCode: '27', defaultReorderLevel: 5, ...over });
    expect((await save({ gstRegistered: true })).body.error.code).toBe('GSTIN_REQUIRED');
    await save({ gstRegistered: true, gstin: '27ABCDE1234F1Z5' }).expect(200);
    expect((await b.agent.get('/api/v1/auth/me')).body.data.business.gstRegistered).toBe(true);
    // The old draft has no tax worked out, so it must be saved again before it can be issued.
    expect((await b.agent.post(`/api/v1/sales/invoices/${b.ids.draft}/finalize`)).body.error.code).toBe('GST_CHANGED');
    await b.agent.patch(`/api/v1/sales/invoices/${b.ids.draft}`).send({ lines: [{ productId: b.ids.product, quantity: 1, unitPrice: 100, taxRatePercent: 18 }] }).expect(200);
    expect((await post(b.agent, `/sales/invoices/${b.ids.draft}/finalize`, {}, 200)).grandTotal).toBe(118);
    // Invoices already issued stay as they were.
    expect(await get(b.agent, `/sales/invoices/${b.ids.invoice}`)).toMatchObject({ gstInvoice: false, grandTotal: 200 });
  });
});
