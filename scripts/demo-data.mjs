// Creates a small set of dummy records through the API, so stock and balances stay
// consistent. Run it once, against a freshly seeded database, with the API running:
//   node scripts/demo-data.mjs
const API = process.env.API_URL || 'http://localhost:4000/api/v1';
const EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@erp.local';
const PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';

let cookie = '';

async function call(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${json.error?.message}`);
  return json.data;
}

const post = (path, body) => call('POST', path, body);
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

await post('/auth/login', { email: EMAIL, password: PASSWORD });

if ((await call('GET', '/products?limit=1')).length > 0) {
  console.error('Products already exist, so no dummy data was added.');
  process.exit(1);
}

await call('PATCH', '/settings/business', {
  businessName: 'Demo Traders',
  stateCode: '27',
  address: 'Sample address, Pune',
  defaultReorderLevel: 5,
  enableRoundOff: true,
});

const [categories, units, taxRates, methods, expenseCategories] = await Promise.all(
  ['categories', 'units', 'tax-rates', 'payment-methods', 'expense-categories'].map((m) => call('GET', `/masters/${m}`))
);
const byName = (list, name) => list.find((x) => x.name === name).id;
const gst18 = taxRates.find((t) => Number(t.ratePercent) === 18).id;
const pieces = units.find((u) => u.symbol === 'pcs').id;

const customers = [];
for (const c of [
  { name: 'Sharma Hardware', phone: '9000000001', stateCode: '27' },
  { name: 'Patel Electricals', phone: '9000000002', stateCode: '24' },
  { name: 'City Builders', phone: '9000000003', stateCode: '27' },
]) {
  customers.push(await post('/customers', c));
}

const suppliers = [];
for (const s of [
  { name: 'National Wholesale', phone: '9000000011', stateCode: '27' },
  { name: 'Western Supplies', phone: '9000000012', stateCode: '24' },
]) {
  suppliers.push(await post('/suppliers', s));
}

const products = [];
for (const [sku, name, category, purchaseCost, sellingPrice, opening] of [
  ['HW-001', 'Brass Valve 1 inch', 'Hardware', 180, 260, 40],
  ['HW-002', 'Steel Hinge', 'Hardware', 35, 55, 120],
  ['EL-001', 'LED Bulb 9W', 'Electronics', 70, 110, 60],
  ['EL-002', 'Extension Board', 'Electronics', 220, 320, 4],
  ['CN-001', 'PVC Tape', 'Consumables', 12, 20, 0],
]) {
  const product = await post('/products', {
    sku,
    name,
    categoryId: byName(categories, category),
    unitId: pieces,
    taxRateId: gst18,
    purchaseCost,
    sellingPrice,
    reorderLevel: 5,
  });
  if (opening > 0) {
    await post('/inventory/adjustments', {
      productId: product.id,
      movementType: 'OPENING_STOCK',
      quantityDelta: opening,
      reason: 'Opening stock',
    });
  }
  products.push(product);
}

const order = await post('/purchases/orders', {
  supplierId: suppliers[0].id,
  orderDate: daysAgo(12),
  status: 'ORDERED',
  lines: [{ productId: products[0].id, orderedQty: 20, unitCost: 180, taxRatePercent: 18 }],
});
const receipt = await post('/purchases/receipts', {
  purchaseOrderId: order.id,
  supplierId: suppliers[0].id,
  receiptDate: daysAgo(10),
  supplierInvoiceRef: 'NW-101',
  lines: [
    { purchaseOrderLineId: order.lines[0].id, productId: products[0].id, receivedQty: 12, unitCost: 180, taxRatePercent: 18 },
  ],
});
await post('/payments/supplier-payments', {
  supplierId: suppliers[0].id,
  paymentDate: daysAgo(8),
  amount: 1000,
  paymentMethodId: byName(methods, 'UPI'),
  allocations: [{ documentId: receipt.id, allocatedAmount: 1000 }],
});

const invoice = async (customer, age, lines) => {
  const draft = await post('/sales/invoices', {
    customerId: customer.id,
    invoiceDate: daysAgo(age),
    dueDate: daysAgo(age - 15),
    lines: lines.map(([p, quantity]) => ({
      productId: products[p].id,
      quantity,
      unitPrice: products[p].sellingPrice,
      taxRatePercent: 18,
    })),
  });
  return post(`/sales/invoices/${draft.id}/finalize`);
};
const first = await invoice(customers[0], 9, [[0, 5], [1, 10]]);
const second = await invoice(customers[1], 6, [[2, 12]]);
await invoice(customers[2], 2, [[1, 20], [2, 5]]);

for (const [customer, inv, amount] of [
  [customers[0], first, first.grandTotal],
  [customers[1], second, 500],
]) {
  await post('/payments/receipts', {
    customerId: customer.id,
    receiptDate: daysAgo(1),
    amount,
    paymentMethodId: byName(methods, 'Cash'),
    allocations: [{ documentId: inv.id, allocatedAmount: amount }],
  });
}

for (const [category, amount, description, age] of [
  ['Rent', 8000, 'Shop rent', 20],
  ['Utilities', 1450, 'Electricity bill', 7],
  ['Transport & Freight', 600, 'Delivery charges', 3],
]) {
  await post('/expenses', {
    expenseDate: daysAgo(age),
    categoryId: byName(expenseCategories, category),
    amount,
    paymentMethodId: byName(methods, 'Cash'),
    description,
    postImmediately: true,
  });
}

await post('/auth/logout');
console.log('Dummy data created: 3 customers, 2 suppliers, 5 products, 3 invoices, 1 purchase, 3 expenses.');
