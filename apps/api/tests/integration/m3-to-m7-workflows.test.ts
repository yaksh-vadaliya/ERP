import 'dotenv/config';
import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const runDbTests = Boolean(process.env.DATABASE_URL);

describe.skipIf(!runDbTests)('M3-M7 End-to-End Business Workflows Integration Tests', () => {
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
    await seedDatabase();
  });

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
  });

  it('executes full Inventory -> PO/GRN -> Sales/PDF/CN -> Payments/Ledger/Expenses -> Dashboard/CSV flow', async () => {

    const admin = request.agent(app);
    await admin.post('/api/v1/auth/login').send({
      email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
    });

    // Ensure business stateCode is 27 (Maharashtra) and roundOff=false for deterministic assertions
    await admin.patch('/api/v1/settings/business').send({
      businessName: 'ERP Test Co',
      stateCode: '27',
      defaultReorderLevel: 5,
      enableRoundOff: false,
    });

    const [cats, units, taxes, methods, expCats] = await Promise.all([
      admin.get('/api/v1/masters/categories'),
      admin.get('/api/v1/masters/units'),
      admin.get('/api/v1/masters/tax-rates'),
      admin.get('/api/v1/masters/payment-methods'),
      admin.get('/api/v1/masters/expense-categories'),
    ]);
    const gst18 = taxes.body.data.find((t: { ratePercent: number }) => t.ratePercent === 18) ?? taxes.body.data[0];

    const ts = Date.now();
    const prodRes = await admin.post('/api/v1/products').send({
      sku: `WF-${ts}`,
      name: `Workflow Widget ${ts}`,
      categoryId: cats.body.data[0].id,
      unitId: units.body.data[0].id,
      taxRateId: gst18.id,
      hsnCode: '8481',
      purchaseCost: 100,
      sellingPrice: 200,
      reorderLevel: 5,
    });
    expect(prodRes.status).toBe(201);
    const prodId = prodRes.body.data.id as string;

    // M3: Negative stock must be blocked
    const negAdj = await admin.post('/api/v1/inventory/adjustments').send({
      productId: prodId,
      movementType: 'MANUAL_ADJUSTMENT',
      quantityDelta: -3,
      reason: 'Should fail negative stock',
    });
    expect(negAdj.status).toBe(400);
    expect(negAdj.body.error.code).toBe('INSUFFICIENT_STOCK');

    // M3: Positive adjustment with Idempotency-Key (replay must not double-add)
    const adjKey = `adj-${ts}`;
    const adj1 = await admin
      .post('/api/v1/inventory/adjustments')
      .set('Idempotency-Key', adjKey)
      .send({ productId: prodId, movementType: 'OPENING_STOCK', quantityDelta: 4, reason: 'Initial count' });
    expect(adj1.status).toBe(201);
    expect(adj1.body.data.currentStock).toBe(4);

    const adjReplay = await admin
      .post('/api/v1/inventory/adjustments')
      .set('Idempotency-Key', adjKey)
      .send({ productId: prodId, movementType: 'OPENING_STOCK', quantityDelta: 4, reason: 'Initial count' });
    expect(adjReplay.status).toBe(201);

    const prodCheck1 = await admin.get(`/api/v1/products/${prodId}`);
    expect(prodCheck1.body.data.currentStock).toBe(4);
    expect(prodCheck1.body.data.stockStatus).toBe('LOW_STOCK');

    // M4: Supplier + PO + Partial & Full Goods Receipt
    const supRes = await admin.post('/api/v1/suppliers').send({
      name: `Test Supplier ${ts}`,
      stateCode: '27',
      openingBalance: 0,
    });
    const supplierId = supRes.body.data.id as string;

    const today = new Date().toISOString().slice(0, 10);
    const poRes = await admin.post('/api/v1/purchases/orders').send({
      supplierId,
      orderDate: today,
      status: 'ORDERED',
      lines: [{ productId: prodId, orderedQty: 10, unitCost: 100, taxRatePercent: 18 }],
    });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.data.id as string;
    const poLineId = poRes.body.data.lines[0].id as string;

    // Receive 6 of 10 -> PARTIALLY_RECEIVED, stock becomes 4 + 6 = 10
    const grn1 = await admin
      .post('/api/v1/purchases/receipts')
      .set('Idempotency-Key', `grn1-${ts}`)
      .send({
        purchaseOrderId: poId,
        supplierId,
        receiptDate: today,
        supplierInvoiceRef: 'SUP-001',
        lines: [{ purchaseOrderLineId: poLineId, productId: prodId, receivedQty: 6, unitCost: 100, taxRatePercent: 18 }],
      });
    expect(grn1.status).toBe(201);
    const grn1Id = grn1.body.data.id as string;

    const poAfter1 = await admin.get(`/api/v1/purchases/orders/${poId}`);
    expect(poAfter1.body.data.status).toBe('PARTIALLY_RECEIVED');

    // Over-receipt blocked (only 4 remaining, trying 5, and also trying duplicate PO line entries 3 + 3 = 6)
    const overGrn = await admin.post('/api/v1/purchases/receipts').send({
      purchaseOrderId: poId,
      supplierId,
      receiptDate: today,
      lines: [{ purchaseOrderLineId: poLineId, productId: prodId, receivedQty: 5, unitCost: 100, taxRatePercent: 18 }],
    });
    expect(overGrn.status).toBe(400);
    expect(overGrn.body.error.code).toBe('OVER_RECEIPT');

    const dupLineOverGrn = await admin.post('/api/v1/purchases/receipts').send({
      purchaseOrderId: poId,
      supplierId,
      receiptDate: today,
      lines: [
        { purchaseOrderLineId: poLineId, productId: prodId, receivedQty: 3, unitCost: 100, taxRatePercent: 18 },
        { purchaseOrderLineId: poLineId, productId: prodId, receivedQty: 3, unitCost: 100, taxRatePercent: 18 },
      ],
    });
    expect(dupLineOverGrn.status).toBe(400);
    expect(dupLineOverGrn.body.error.code).toBe('OVER_RECEIPT');

    // M5: Customer + Draft Invoice + Atomic Insufficient Stock Guard + Finalize + PDF + Credit Note
    const custRes = await admin.post('/api/v1/customers').send({
      name: `Test Customer ${ts}`,
      stateCode: '27', // intra-state -> CGST + SGST
      openingBalance: 500,
    });
    const customerId = custRes.body.data.id as string;

    // Try selling 12 when stock is 10 -> Finalize must fail atomically
    const overInv = await admin.post('/api/v1/sales/invoices').send({
      customerId,
      invoiceDate: today,
      lines: [{ productId: prodId, quantity: 12, unitPrice: 200, discountAmount: 0, taxRatePercent: 18 }],
    });
    const failFinalize = await admin.post(`/api/v1/sales/invoices/${overInv.body.data.id}/finalize`);
    expect(failFinalize.status).toBe(400);
    expect(failFinalize.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Create valid invoice for qty 3 (3 * 200 = 600 + 18% GST = 708, CGST 54 + SGST 54)
    const invRes = await admin.post('/api/v1/sales/invoices').send({
      customerId,
      invoiceDate: today,
      lines: [{ productId: prodId, quantity: 3, unitPrice: 200, discountAmount: 0, taxRatePercent: 18 }],
    });
    expect(invRes.status).toBe(201);
    const invId = invRes.body.data.id as string;
    const invLineId = invRes.body.data.lines[0].id as string;
    expect(invRes.body.data.cgstTotal).toBe(54);
    expect(invRes.body.data.sgstTotal).toBe(54);
    expect(invRes.body.data.grandTotal).toBe(708);

    const finalizeKey = `fin-${ts}`;
    const fin1 = await admin.post(`/api/v1/sales/invoices/${invId}/finalize`).set('Idempotency-Key', finalizeKey);
    expect(fin1.status).toBe(200);
    expect(fin1.body.data.status).toBe('ISSUED');
    expect(fin1.body.data.invoiceNumber).toBeTruthy();

    // Replay finalize with same key must not deduct stock twice
    await admin.post(`/api/v1/sales/invoices/${invId}/finalize`).set('Idempotency-Key', finalizeKey);
    const prodAfterSale = await admin.get(`/api/v1/products/${prodId}`);
    expect(prodAfterSale.body.data.currentStock).toBe(7); // 10 - 3

    // PDF stream check
    const pdfRes = await admin.get(`/api/v1/sales/invoices/${invId}/pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Issue Credit Note for 1 returned item (236.00) -> stock becomes 8, creditedAmount=236
    const cnRes = await admin
      .post('/api/v1/sales/credit-notes')
      .set('Idempotency-Key', `cn-${ts}`)
      .send({
        salesInvoiceId: invId,
        issueDate: today,
        reason: 'Damaged piece returned',
        restockItems: true,
        lines: [{ invoiceLineId: invLineId, quantity: 1 }],
      });
    expect(cnRes.status).toBe(201);
    expect(cnRes.body.data.grandTotal).toBe(236);

    const prodAfterReturn = await admin.get(`/api/v1/products/${prodId}`);
    expect(prodAfterReturn.body.data.currentStock).toBe(8);

    // Verify remainingCreditQty on invoice detail (3 - 1 = 2)
    const invDetailAfterCn = await admin.get(`/api/v1/sales/invoices/${invId}`);
    expect(invDetailAfterCn.body.data.lines[0].remainingCreditQty).toBe(2);

    // Duplicate allocation IDs attempting to over-allocate > 472 due must be blocked
    const dupAllocRes = await admin.post('/api/v1/payments/receipts').send({
      customerId,
      receiptDate: today,
      amount: 600,
      paymentMethodId: methods.body.data[0].id,
      allocations: [
        { documentId: invId, allocatedAmount: 300 },
        { documentId: invId, allocatedAmount: 300 },
      ],
    });
    expect(dupAllocRes.status).toBe(400);
    expect(dupAllocRes.body.error.code).toBe('EXCEEDS_INVOICE_DUE');

    // M6: Customer partial receipt (300) + reversal + Supplier payment + Expense
    const rcpRes = await admin
      .post('/api/v1/payments/receipts')
      .set('Idempotency-Key', `rcp-${ts}`)
      .send({
        customerId,
        receiptDate: today,
        amount: 300,
        paymentMethodId: methods.body.data[0].id,
        reference: 'UPI-123',
        allocations: [{ documentId: invId, allocatedAmount: 300 }],
      });
    expect(rcpRes.status).toBe(201);
    const receiptId = rcpRes.body.data.id as string;

    // Customer ledger balance = 500 (opening) + 708 (inv) - 236 (cn) - 300 (receipt) = 672
    const ledgerRes = await admin.get(`/api/v1/customers/${customerId}/ledger`);
    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.data.summary.outstandingBalance).toBe(672);

    // Reverse receipt -> balance returns to 972
    const revRes = await admin
      .post(`/api/v1/payments/receipts/${receiptId}/reverse`)
      .send({ reason: 'Cheque bounced' });
    expect(revRes.status).toBe(200);

    const ledgerAfterRev = await admin.get(`/api/v1/customers/${customerId}/ledger`);
    expect(ledgerAfterRev.body.data.summary.outstandingBalance).toBe(972);

    // Supplier payment against grn1
    const supPay = await admin
      .post('/api/v1/payments/supplier-payments')
      .set('Idempotency-Key', `sp-${ts}`)
      .send({
        supplierId,
        paymentDate: today,
        amount: 500,
        paymentMethodId: methods.body.data[0].id,
        allocations: [{ documentId: grn1Id, allocatedAmount: 500 }],
      });
    expect(supPay.status).toBe(201);

    // Expense create & post
    const expRes = await admin.post('/api/v1/expenses').send({
      expenseDate: today,
      categoryId: expCats.body.data[0].id,
      amount: 1500,
      paymentMethodId: methods.body.data[0].id,
      description: 'Local courier charges',
      postImmediately: true,
    });
    expect(expRes.status).toBe(201);
    expect(expRes.body.data.status).toBe('POSTED');

    // M7: Dashboard & CSV Reports
    const dashRes = await admin.get('/api/v1/dashboard/summary');
    expect(dashRes.status).toBe(200);
    const { salesTotal, salesCredited } = dashRes.body.data.kpis;
    expect(salesTotal + salesCredited).toBeGreaterThanOrEqual(708);

    const csvRes = await admin.get('/api/v1/reports/sales?format=csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Invoice #');

    // Staff without reports:export gets 403 on CSV export
    const staff = request.agent(app);
    await staff.post('/api/v1/auth/login').send({
      email: process.env.SEED_STAFF_EMAIL || 'staff@erp.local',
      password: process.env.SEED_STAFF_PASSWORD || 'Staff@12345',
    });
    const staffCsv = await staff.get('/api/v1/reports/sales?format=csv');
    expect(staffCsv.status).toBe(403);
  });
});
