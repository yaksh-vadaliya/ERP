import { Router } from 'express';
import { PERMISSIONS } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { getCustomerBalances, getSupplierBalances } from '../../lib/ledger.js';
import { round2 } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { businessToday } from '../../lib/businessDate.js';
import { getStockStatus } from '../../lib/stock.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requirePermission(PERMISSIONS.DASHBOARD_VIEW));

dashboardRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const now = businessToday();
    const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const defaultTo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : defaultFrom;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : defaultTo;

    const [
      salesAgg,
      purchasesAgg,
      expensesAgg,
      customerBalances,
      supplierBalances,
      activeProducts,
      recentInvoices,
      recentReceipts,
      recentGoodsReceipts,
      recentExpenses,
    ] = await Promise.all([
      prisma.salesInvoice.aggregate({
        where: {
          status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] },
          invoiceDate: { gte: from, lte: to },
        },
        _sum: { grandTotal: true },
        _count: { id: true },
      }),
      prisma.goodsReceipt.aggregate({
        where: {
          status: 'CONFIRMED',
          receiptDate: { gte: from, lte: to },
        },
        _sum: { grandTotal: true },
        _count: { id: true },
      }),
      prisma.expense.aggregate({
        where: {
          status: 'POSTED',
          expenseDate: { gte: from, lte: to },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      getCustomerBalances(),
      getSupplierBalances(),
      prisma.product.findMany({
        where: { isArchived: false, isActive: true },
        select: {
          id: true,
          sku: true,
          name: true,
          currentStock: true,
          reorderLevel: true,
          purchaseCost: true,
          unit: { select: { symbol: true } },
        },
        orderBy: [{ currentStock: 'asc' }, { name: 'asc' }],
      }),
      prisma.salesInvoice.findMany({
        where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { customer: { select: { name: true } } },
      }),
      prisma.customerReceipt.findMany({
        where: { status: 'POSTED' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { customer: { select: { name: true } } },
      }),
      prisma.goodsReceipt.findMany({
        where: { status: 'CONFIRMED' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { supplier: { select: { name: true } } },
      }),
      prisma.expense.findMany({
        where: { status: 'POSTED' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { category: { select: { name: true } } },
      }),
    ]);

    const totalReceivables = round2(customerBalances.reduce((s, c) => s + Math.max(0, c.outstandingBalance), 0));
    const totalPayables = round2(supplierBalances.reduce((s, sp) => s + Math.max(0, sp.outstandingBalance), 0));

    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const lowStockAlerts: Array<{
      id: string;
      sku: string;
      name: string;
      currentStock: number;
      reorderLevel: number;
      unitSymbol: string;
      stockStatus: string;
    }> = [];

    for (const p of activeProducts) {
      const current = Number(p.currentStock);
      const reorder = Number(p.reorderLevel);
      const st = getStockStatus(current, reorder);
      if (st === 'OUT_OF_STOCK') {
        outOfStockCount += 1;
        lowStockAlerts.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          currentStock: current,
          reorderLevel: reorder,
          unitSymbol: p.unit.symbol,
          stockStatus: st,
        });
      } else if (st === 'LOW_STOCK') {
        lowStockCount += 1;
        lowStockAlerts.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          currentStock: current,
          reorderLevel: reorder,
          unitSymbol: p.unit.symbol,
          stockStatus: st,
        });
      } else {
        inStockCount += 1;
      }
    }

    const recentTransactions = [
      ...recentInvoices.map((i) => ({
        id: i.id,
        type: 'INVOICE',
        reference: i.invoiceNumber ?? i.id,
        partyOrLabel: i.customer.name,
        date: i.invoiceDate.toISOString().slice(0, 10),
        amount: Number(i.grandTotal),
        createdAt: i.createdAt.toISOString(),
      })),
      ...recentReceipts.map((r) => ({
        id: r.id,
        type: 'RECEIPT',
        reference: r.receiptNumber,
        partyOrLabel: r.customer.name,
        date: r.receiptDate.toISOString().slice(0, 10),
        amount: Number(r.amount),
        createdAt: r.createdAt.toISOString(),
      })),
      ...recentGoodsReceipts.map((g) => ({
        id: g.id,
        type: 'GOODS_RECEIPT',
        reference: g.receiptNumber,
        partyOrLabel: g.supplier.name,
        date: g.receiptDate.toISOString().slice(0, 10),
        amount: Number(g.grandTotal),
        createdAt: g.createdAt.toISOString(),
      })),
      ...recentExpenses.map((e) => ({
        id: e.id,
        type: 'EXPENSE',
        reference: e.expenseNumber,
        partyOrLabel: `${e.category.name}: ${e.description}`,
        date: e.expenseDate.toISOString().slice(0, 10),
        amount: Number(e.amount),
        createdAt: e.createdAt.toISOString(),
      })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);

    res.json({
      data: {
        period: {
          from: from.toISOString().slice(0, 10),
          to: to.toISOString().slice(0, 10),
        },
        kpis: {
          salesTotal: round2(Number(salesAgg._sum.grandTotal ?? 0)),
          salesCount: salesAgg._count.id,
          purchasesTotal: round2(Number(purchasesAgg._sum.grandTotal ?? 0)),
          purchasesCount: purchasesAgg._count.id,
          expensesTotal: round2(Number(expensesAgg._sum.amount ?? 0)),
          expensesCount: expensesAgg._count.id,
          totalReceivables,
          totalPayables,
        },
        inventory: {
          totalProducts: activeProducts.length,
          inStockCount,
          lowStockCount,
          outOfStockCount,
        },
        lowStockAlerts: lowStockAlerts.slice(0, 10),
        recentTransactions,
      },
    });
  })
);
