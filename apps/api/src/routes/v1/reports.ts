import { Router, type Request, type Response } from 'express';
import { Prisma, SalesInvoiceStatus } from '@prisma/client';
import { PERMISSIONS } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { businessToday } from '../../lib/businessDate.js';
import { ForbiddenError } from '../../lib/errors.js';
import { getCustomerBalances, getSupplierBalances } from '../../lib/ledger.js';
import { round2 } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { getStockStatus } from '../../lib/stock.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth, requirePermission(PERMISSIONS.REPORTS_VIEW));

function escapeCsvCell(val: unknown): string {
  let s = val === null || val === undefined ? '' : String(val);
  // Stop spreadsheet apps from running user text as a formula; plain numbers are left alone.
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function sendCsvOrJson(
  req: Request,
  res: Response,
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>,
  jsonPayload: unknown
): void {
  if (req.query.format === 'csv') {
    if (!req.auth!.permissions.has(PERMISSIONS.REPORTS_EXPORT)) {
      throw new ForbiddenError('You do not have permission to export CSV reports');
    }
    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvLines.join('\r\n'));
    return;
  }

  res.json({ data: jsonPayload });
}

// 1. Sales Report
reportsRouter.get(
  '/sales',
  asyncHandler(async (req, res) => {
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : undefined;
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

    const where: Prisma.SalesInvoiceWhereInput = {
      ...(status === 'OVERDUE'
        ? { status: { in: ['ISSUED', 'PARTIALLY_PAID'] }, dueDate: { lt: businessToday() } }
        : { status: (status as SalesInvoiceStatus | undefined) ?? { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] } }),
      ...(from || to
        ? {
            invoiceDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const invoices = await prisma.salesInvoice.findMany({
      where,
      orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      include: { customer: { select: { code: true, name: true, gstin: true } } },
    });

    const rows = invoices.map((inv) => {
      const grandTotal = Number(inv.grandTotal);
      const paidAmount = Number(inv.paidAmount);
      const creditedAmount = Number(inv.creditedAmount);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber ?? 'DRAFT',
        invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
        customerCode: inv.customer.code,
        customerName: inv.customer.name,
        status: inv.status,
        subtotal: Number(inv.subtotal),
        taxTotal: round2(Number(inv.cgstTotal) + Number(inv.sgstTotal) + Number(inv.igstTotal)),
        grandTotal,
        paidAmount,
        creditedAmount,
        netSales: inv.status === 'CANCELLED' || inv.status === 'DRAFT' ? 0 : round2(grandTotal - creditedAmount),
        balanceDue: inv.status === 'CANCELLED' ? 0 : Math.max(0, round2(grandTotal - paidAmount - creditedAmount)),
      };
    });

    const totals = {
      count: rows.length,
      subtotal: round2(rows.reduce((s, r) => s + r.subtotal, 0)),
      taxTotal: round2(rows.reduce((s, r) => s + r.taxTotal, 0)),
      grandTotal: round2(rows.reduce((s, r) => s + r.grandTotal, 0)),
      creditedAmount: round2(rows.reduce((s, r) => s + r.creditedAmount, 0)),
      netSales: round2(rows.reduce((s, r) => s + r.netSales, 0)),
      paidAmount: round2(rows.reduce((s, r) => s + r.paidAmount, 0)),
      balanceDue: round2(rows.reduce((s, r) => s + r.balanceDue, 0)),
    };

    sendCsvOrJson(
      req,
      res,
      'sales-report.csv',
      ['Invoice #', 'Date', 'Customer Code', 'Customer', 'Status', 'Subtotal', 'Tax', 'Grand Total', 'Paid', 'Credited', 'Net Sales', 'Balance Due'],
      rows.map((r) => [
        r.invoiceNumber,
        r.invoiceDate,
        r.customerCode,
        r.customerName,
        r.status,
        r.subtotal.toFixed(2),
        r.taxTotal.toFixed(2),
        r.grandTotal.toFixed(2),
        r.paidAmount.toFixed(2),
        r.creditedAmount.toFixed(2),
        r.netSales.toFixed(2),
        r.balanceDue.toFixed(2),
      ]),
      { rows, totals }
    );
  })
);

// 2. Purchase Report
reportsRouter.get(
  '/purchases',
  asyncHandler(async (req, res) => {
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : undefined;
    const supplierId = typeof req.query.supplierId === 'string' && req.query.supplierId ? req.query.supplierId : undefined;

    const where: Prisma.GoodsReceiptWhereInput = {
      status: 'CONFIRMED',
      ...(supplierId ? { supplierId } : {}),
      ...(from || to
        ? {
            receiptDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const receipts = await prisma.goodsReceipt.findMany({
      where,
      orderBy: [{ receiptDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        supplier: { select: { code: true, name: true } },
        purchaseOrder: { select: { poNumber: true } },
      },
    });

    const rows = receipts.map((gr) => {
      const grandTotal = Number(gr.grandTotal);
      const paidAmount = Number(gr.paidAmount);
      return {
        id: gr.id,
        receiptNumber: gr.receiptNumber,
        poNumber: gr.purchaseOrder?.poNumber ?? 'Direct',
        receiptDate: gr.receiptDate.toISOString().slice(0, 10),
        supplierCode: gr.supplier.code,
        supplierName: gr.supplier.name,
        supplierInvoiceRef: gr.supplierInvoiceRef,
        subtotal: Number(gr.subtotal),
        taxTotal: Number(gr.taxTotal),
        grandTotal,
        paidAmount,
        balanceDue: Math.max(0, round2(grandTotal - paidAmount)),
      };
    });

    const totals = {
      count: rows.length,
      subtotal: round2(rows.reduce((s, r) => s + r.subtotal, 0)),
      taxTotal: round2(rows.reduce((s, r) => s + r.taxTotal, 0)),
      grandTotal: round2(rows.reduce((s, r) => s + r.grandTotal, 0)),
      paidAmount: round2(rows.reduce((s, r) => s + r.paidAmount, 0)),
      balanceDue: round2(rows.reduce((s, r) => s + r.balanceDue, 0)),
    };

    sendCsvOrJson(
      req,
      res,
      'purchase-report.csv',
      ['Receipt #', 'PO #', 'Date', 'Supplier Code', 'Supplier', 'Supplier Ref', 'Subtotal', 'Tax', 'Grand Total', 'Paid', 'Balance Due'],
      rows.map((r) => [
        r.receiptNumber,
        r.poNumber,
        r.receiptDate,
        r.supplierCode,
        r.supplierName,
        r.supplierInvoiceRef,
        r.subtotal.toFixed(2),
        r.taxTotal.toFixed(2),
        r.grandTotal.toFixed(2),
        r.paidAmount.toFixed(2),
        r.balanceDue.toFixed(2),
      ]),
      { rows, totals }
    );
  })
);

// 3. Inventory Report
reportsRouter.get(
  '/inventory',
  asyncHandler(async (req, res) => {
    const stockStatusFilter = typeof req.query.stockStatus === 'string' ? req.query.stockStatus : 'ALL';

    const products = await prisma.product.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      include: {
        category: { select: { name: true } },
        unit: { select: { symbol: true } },
      },
    });

    const allRows = products.map((p) => {
      const currentStock = Number(p.currentStock);
      const reorderLevel = Number(p.reorderLevel);
      const purchaseCost = Number(p.purchaseCost);
      const stockStatus = getStockStatus(currentStock, reorderLevel);
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category.name,
        unit: p.unit.symbol,
        currentStock,
        reorderLevel,
        purchaseCost,
        stockValue: round2(currentStock * purchaseCost),
        stockStatus,
      };
    });

    const rows =
      stockStatusFilter === 'LOW_OR_OUT'
        ? allRows.filter((r) => r.stockStatus === 'LOW_STOCK' || r.stockStatus === 'OUT_OF_STOCK')
        : stockStatusFilter !== 'ALL'
          ? allRows.filter((r) => r.stockStatus === stockStatusFilter)
          : allRows;

    const totals = {
      count: rows.length,
      totalStockValue: round2(rows.reduce((s, r) => s + r.stockValue, 0)),
    };

    sendCsvOrJson(
      req,
      res,
      'inventory-report.csv',
      ['SKU', 'Product', 'Category', 'Unit', 'Stock On Hand', 'Reorder Level', 'Unit Cost', 'Stock Value', 'Status'],
      rows.map((r) => [
        r.sku,
        r.name,
        r.category,
        r.unit,
        r.currentStock,
        r.reorderLevel,
        r.purchaseCost.toFixed(2),
        r.stockValue.toFixed(2),
        r.stockStatus,
      ]),
      { rows, totals }
    );
  })
);

// 4. Customer Receivables / Supplier Payables Report
reportsRouter.get(
  '/balances',
  asyncHandler(async (req, res) => {
    const type = req.query.type === 'payables' ? 'payables' : 'receivables';
    const rows = type === 'payables' ? await getSupplierBalances() : await getCustomerBalances();
    const totals = {
      count: rows.length,
      totalBilled: round2(rows.reduce((s, r) => s + r.totalBilled, 0)),
      totalPaid: round2(rows.reduce((s, r) => s + r.totalPaid, 0)),
      outstandingBalance: round2(rows.reduce((s, r) => s + r.outstandingBalance, 0)),
    };

    sendCsvOrJson(
      req,
      res,
      `${type}-report.csv`,
      ['Code', 'Name', 'Phone', 'Opening Balance', 'Total Billed', 'Credited', 'Paid', 'Outstanding Balance'],
      rows.map((r) => [
        r.code,
        r.name,
        r.phone,
        r.openingBalance.toFixed(2),
        r.totalBilled.toFixed(2),
        r.totalCredited.toFixed(2),
        r.totalPaid.toFixed(2),
        r.outstandingBalance.toFixed(2),
      ]),
      { type, rows, totals }
    );
  })
);

// 5. Expense Summary Report
reportsRouter.get(
  '/expenses',
  asyncHandler(async (req, res) => {
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : undefined;
    const categoryId = typeof req.query.categoryId === 'string' && req.query.categoryId ? req.query.categoryId : undefined;

    const where: Prisma.ExpenseWhereInput = {
      status: 'POSTED',
      ...(categoryId ? { categoryId } : {}),
      ...(from || to
        ? {
            expenseDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        category: { select: { name: true } },
        paymentMethod: { select: { name: true } },
      },
    });

    const rows = expenses.map((e) => ({
      id: e.id,
      expenseNumber: e.expenseNumber,
      expenseDate: e.expenseDate.toISOString().slice(0, 10),
      category: e.category.name,
      paymentMethod: e.paymentMethod.name,
      reference: e.reference,
      description: e.description,
      amount: Number(e.amount),
    }));

    const byCategoryMap = new Map<string, number>();
    for (const r of rows) {
      byCategoryMap.set(r.category, round2((byCategoryMap.get(r.category) ?? 0) + r.amount));
    }
    const byCategory = Array.from(byCategoryMap.entries()).map(([category, total]) => ({ category, total }));

    const totals = {
      count: rows.length,
      totalAmount: round2(rows.reduce((s, r) => s + r.amount, 0)),
    };

    sendCsvOrJson(
      req,
      res,
      'expense-report.csv',
      ['Expense #', 'Date', 'Category', 'Method', 'Reference', 'Description', 'Amount'],
      rows.map((r) => [
        r.expenseNumber,
        r.expenseDate,
        r.category,
        r.paymentMethod,
        r.reference,
        r.description,
        r.amount.toFixed(2),
      ]),
      { rows, byCategory, totals }
    );
  })
);
