import { Router } from 'express';
import { DocumentType, Prisma, PurchaseOrderStatus } from '@prisma/client';
import { z } from 'zod';
import {
  cancelReasonSchema,
  confirmGoodsReceiptSchema,
  createPurchaseOrderSchema,
  PERMISSIONS,
  updatePurchaseOrderSchema,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { readSort } from '../../lib/sort.js';
import { lockRows } from '../../lib/locks.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { executeIdempotent } from '../../lib/idempotency.js';
import { calculateLineAmounts, round2, round3 } from '../../lib/money.js';
import { getBusiness, withoutGst } from '../../lib/business.js';
import { prisma } from '../../lib/prisma.js';
import { allocateNextNumber } from '../../lib/sequence.js';
import { applyStockMovement } from '../../lib/stock.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const purchasesRouter = Router();
const uuidParam = z.string().uuid('Invalid identifier');

purchasesRouter.use(requireAuth);

function serializePurchaseOrder(po: {
  id: string;
  poNumber: string;
  supplierId: string;
  orderDate: Date;
  expectedDate: Date | null;
  status: PurchaseOrderStatus;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  notes: string;
  cancelReason: string;
  createdAt: Date;
  updatedAt: Date;
  supplier?: { id: string; code: string; name: string };
  lines?: Array<{
    id: string;
    productId: string;
    orderedQty: number;
    receivedQty: number;
    unitCost: number;
    discountAmount: number;
    taxRatePercent: number;
    taxAmount: number;
    lineTotal: number;
    product?: { id: string; sku: string; name: string; unit?: { symbol: string } };
  }>;
}) {
  return {
    ...po,
    orderDate: po.orderDate.toISOString().slice(0, 10),
    expectedDate: po.expectedDate ? po.expectedDate.toISOString().slice(0, 10) : null,
    subtotal: Number(po.subtotal),
    discountTotal: Number(po.discountTotal),
    taxTotal: Number(po.taxTotal),
    grandTotal: Number(po.grandTotal),
    ...(po.lines
      ? {
          lines: po.lines.map((l) => ({
            ...l,
            orderedQty: Number(l.orderedQty),
            receivedQty: Number(l.receivedQty),
            remainingQty: round3(Number(l.orderedQty) - Number(l.receivedQty)),
            unitCost: Number(l.unitCost),
            discountAmount: Number(l.discountAmount),
            taxRatePercent: Number(l.taxRatePercent),
            taxAmount: Number(l.taxAmount),
            lineTotal: Number(l.lineTotal),
          })),
        }
      : {}),
  };
}

function buildPoLines(lines: z.infer<typeof createPurchaseOrderSchema>['lines']) {
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let grandTotal = 0;

  const computed = lines.map((line) => {
    const calc = calculateLineAmounts({
      quantity: line.orderedQty,
      unitPrice: line.unitCost,
      discountAmount: line.discountAmount ?? 0,
      taxRatePercent: line.taxRatePercent,
      isInterState: true,
    });
    subtotal = round2(subtotal + calc.taxableAmount);
    discountTotal = round2(discountTotal + calc.discountAmount);
    taxTotal = round2(taxTotal + calc.taxAmount);
    grandTotal = round2(grandTotal + calc.lineTotal);
    return {
      productId: line.productId,
      orderedQty: round3(line.orderedQty),
      unitCost: round2(line.unitCost),
      discountAmount: calc.discountAmount,
      taxRatePercent: round2(line.taxRatePercent),
      taxAmount: calc.taxAmount,
      lineTotal: calc.lineTotal,
    };
  });

  return { computed, subtotal, discountTotal, taxTotal, grandTotal };
}

purchasesRouter.get(
  '/orders',
  requirePermission(PERMISSIONS.PURCHASES_VIEW),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' && req.query.status ? (req.query.status as PurchaseOrderStatus) : undefined;
    const supplierId = typeof req.query.supplierId === 'string' && req.query.supplierId ? req.query.supplierId : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.PurchaseOrderWhereInput = {
      ...(status ? { status } : {}),
      ...(supplierId ? { supplierId } : {}),
      ...(search
        ? {
            OR: [
              { poNumber: { contains: search, mode: 'insensitive' } },
              { supplier: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: readSort<Prisma.PurchaseOrderOrderByWithRelationInput>(req, {
          number: (dir) => ({ poNumber: dir }),
          date: (dir) => ({ orderDate: dir }),
          supplier: (dir) => ({ supplier: { name: dir } }),
          status: (dir) => ({ status: dir }),
          total: (dir) => ({ grandTotal: dir }),
        }, [{ createdAt: 'desc' }]),
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, name: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      }),
      prisma.purchaseOrder.count({ where }),
    ]);

    res.json({
      data: rows.map(serializePurchaseOrder),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

purchasesRouter.get(
  '/orders/:id',
  requirePermission(PERMISSIONS.PURCHASES_VIEW),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: { select: { id: true, code: true, name: true, phone: true, gstin: true } },
        lines: {
          include: {
            product: { select: { id: true, sku: true, name: true, unit: { select: { symbol: true } } } },
          },
        },
        goodsReceipts: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, receiptNumber: true, receiptDate: true, supplierInvoiceRef: true, grandTotal: true, status: true },
        },
      },
    });
    if (!po) throw new NotFoundError('Purchase order not found');

    res.json({
      data: {
        ...serializePurchaseOrder(po),
        goodsReceipts: po.goodsReceipts.map((g) => ({
          ...g,
          receiptDate: g.receiptDate.toISOString().slice(0, 10),
          grandTotal: Number(g.grandTotal),
        })),
      },
    });
  })
);

purchasesRouter.post(
  '/orders',
  requirePermission(PERMISSIONS.PURCHASES_MANAGE),
  validateBody(createPurchaseOrderSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createPurchaseOrderSchema>;

    const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
    if (!supplier || supplier.isArchived) {
      throw new AppError(400, 'INVALID_SUPPLIER', 'Selected supplier is invalid or archived');
    }

    const productIds = Array.from(new Set(input.lines.map((l) => l.productId)));
    const foundProducts = await prisma.product.findMany({ where: { id: { in: productIds }, isArchived: false } });
    if (foundProducts.length !== productIds.length) {
      throw new AppError(400, 'INVALID_PRODUCT', 'One or more selected products are invalid or archived');
    }

    const { computed, subtotal, discountTotal, taxTotal, grandTotal } = buildPoLines(
      withoutGst(input.lines, (await getBusiness()).gstRegistered)
    );

    const created = await prisma.$transaction(async (tx) => {
      const poNumber = await allocateNextNumber(tx, DocumentType.PURCHASE_ORDER);
      const po = await tx.purchaseOrder.create({
        data: {
          poNumber,
          supplierId: input.supplierId,
          orderDate: new Date(input.orderDate),
          expectedDate: input.expectedDate ? new Date(input.expectedDate) : null,
          status: input.status,
          subtotal,
          discountTotal,
          taxTotal,
          grandTotal,
          notes: input.notes ?? '',
          createdById: req.auth!.userId,
          lines: { create: computed },
        },
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, name: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PURCHASE_ORDER_CREATED',
          entityType: 'PurchaseOrder',
          entityId: po.id,
          metadata: { poNumber: po.poNumber, status: po.status, grandTotal },
          ipAddress: req.ip,
        },
        tx
      );

      return po;
    });

    res.status(201).json({ data: serializePurchaseOrder(created) });
  })
);

purchasesRouter.patch(
  '/orders/:id',
  requirePermission(PERMISSIONS.PURCHASES_MANAGE),
  validateBody(updatePurchaseOrderSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const input = req.body as z.infer<typeof updatePurchaseOrderSchema>;

    const existing = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Purchase order not found');
    if (existing.status !== PurchaseOrderStatus.DRAFT) {
      throw new AppError(400, 'INVALID_STATUS', 'Only DRAFT purchase orders can be edited');
    }

    if (input.supplierId) {
      const sup = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
      if (!sup || sup.isArchived) {
        throw new AppError(400, 'INVALID_SUPPLIER', 'Selected supplier is invalid or archived');
      }
    }
    if (input.lines) {
      const productIds = Array.from(new Set(input.lines.map((l) => l.productId)));
      const foundProducts = await prisma.product.findMany({ where: { id: { in: productIds }, isArchived: false } });
      if (foundProducts.length !== productIds.length) {
        throw new AppError(400, 'INVALID_PRODUCT', 'One or more selected products are invalid or archived');
      }
    }

    const lineCalc = input.lines ? buildPoLines(withoutGst(input.lines, (await getBusiness()).gstRegistered)) : null;

    const updated = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'PurchaseOrder', [id]);
      const current = await tx.purchaseOrder.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (current.status !== PurchaseOrderStatus.DRAFT) {
        throw new AppError(400, 'INVALID_STATUS', 'Only DRAFT purchase orders can be edited');
      }
      if (lineCalc) {
        await tx.purchaseOrderLine.deleteMany({ where: { purchaseOrderId: id } });
      }
      const po = await tx.purchaseOrder.update({
        where: { id },
        data: {
          ...(input.supplierId ? { supplierId: input.supplierId } : {}),
          ...(input.orderDate ? { orderDate: new Date(input.orderDate) } : {}),
          ...(input.expectedDate !== undefined
            ? { expectedDate: input.expectedDate ? new Date(input.expectedDate) : null }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(lineCalc
            ? {
                subtotal: lineCalc.subtotal,
                discountTotal: lineCalc.discountTotal,
                taxTotal: lineCalc.taxTotal,
                grandTotal: lineCalc.grandTotal,
                lines: { create: lineCalc.computed },
              }
            : {}),
        },
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, name: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PURCHASE_ORDER_UPDATED',
          entityType: 'PurchaseOrder',
          entityId: po.id,
          metadata: { poNumber: po.poNumber },
          ipAddress: req.ip,
        },
        tx
      );

      return po;
    });

    res.json({ data: serializePurchaseOrder(updated) });
  })
);

purchasesRouter.post(
  '/orders/:id/order',
  requirePermission(PERMISSIONS.PURCHASES_MANAGE),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const existing = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Purchase order not found');
    if (existing.status !== PurchaseOrderStatus.DRAFT) {
      throw new AppError(400, 'INVALID_STATUS', 'Only DRAFT purchase orders can be marked as ORDERED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'PurchaseOrder', [id]);
      const current = await tx.purchaseOrder.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (current.status !== PurchaseOrderStatus.DRAFT) {
        throw new AppError(400, 'INVALID_STATUS', 'Only DRAFT purchase orders can be marked as ORDERED');
      }
      const po = await tx.purchaseOrder.update({
        where: { id },
        data: { status: PurchaseOrderStatus.ORDERED },
        include: { supplier: { select: { id: true, code: true, name: true } } },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PURCHASE_ORDER_ORDERED',
          entityType: 'PurchaseOrder',
          entityId: po.id,
          metadata: { poNumber: po.poNumber },
          ipAddress: req.ip,
        },
        tx
      );
      return po;
    });

    res.json({ data: serializePurchaseOrder(updated) });
  })
);

purchasesRouter.post(
  '/orders/:id/cancel',
  requirePermission(PERMISSIONS.PURCHASES_CANCEL),
  validateBody(cancelReasonSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { reason } = req.body as { reason: string };

    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { lines: true },
    });
    if (!existing) throw new NotFoundError('Purchase order not found');
    if (existing.status === PurchaseOrderStatus.CANCELLED || existing.status === PurchaseOrderStatus.RECEIVED) {
      throw new AppError(400, 'INVALID_STATUS', 'This purchase order cannot be cancelled');
    }
    const anyReceived = existing.lines.some((l) => Number(l.receivedQty) > 0);
    if (anyReceived) {
      throw new AppError(400, 'ALREADY_PARTIALLY_RECEIVED', 'Cannot cancel a purchase order that already has received goods');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'PurchaseOrder', [id]);
      const received = await tx.purchaseOrderLine.count({ where: { purchaseOrderId: id, receivedQty: { gt: 0 } } });
      if (received > 0) {
        throw new AppError(400, 'ALREADY_PARTIALLY_RECEIVED', 'Cannot cancel a purchase order that already has received goods');
      }
      const po = await tx.purchaseOrder.update({
        where: { id },
        data: { status: PurchaseOrderStatus.CANCELLED, cancelReason: reason },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PURCHASE_ORDER_CANCELLED',
          entityType: 'PurchaseOrder',
          entityId: po.id,
          metadata: { poNumber: po.poNumber, reason },
          ipAddress: req.ip,
        },
        tx
      );
      return po;
    });

    res.json({ data: serializePurchaseOrder(updated) });
  })
);

// Goods Receipts
purchasesRouter.get(
  '/receipts',
  requirePermission(PERMISSIONS.PURCHASES_VIEW),
  asyncHandler(async (req, res) => {
    const supplierId = typeof req.query.supplierId === 'string' && req.query.supplierId ? req.query.supplierId : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.GoodsReceiptWhereInput = supplierId ? { supplierId } : {};

    const [rows, total] = await Promise.all([
      prisma.goodsReceipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          purchaseOrder: { select: { id: true, poNumber: true } },
          lines: {
            include: { product: { select: { id: true, sku: true, name: true } } },
          },
        },
      }),
      prisma.goodsReceipt.count({ where }),
    ]);

    res.json({
      data: rows.map((r) => ({
        ...r,
        receiptDate: r.receiptDate.toISOString().slice(0, 10),
        subtotal: Number(r.subtotal),
        taxTotal: Number(r.taxTotal),
        grandTotal: Number(r.grandTotal),
        paidAmount: Number(r.paidAmount),
        lines: r.lines.map((l) => ({
          ...l,
          receivedQty: Number(l.receivedQty),
          unitCost: Number(l.unitCost),
          taxRatePercent: Number(l.taxRatePercent),
          taxAmount: Number(l.taxAmount),
          lineTotal: Number(l.lineTotal),
        })),
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

purchasesRouter.post(
  '/receipts',
  requirePermission(PERMISSIONS.PURCHASES_RECEIVE),
  validateBody(confirmGoodsReceiptSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof confirmGoodsReceiptSchema>;

    await executeIdempotent(req, res, 201, async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: input.supplierId } });
      if (!supplier || supplier.isArchived) {
        throw new AppError(400, 'INVALID_SUPPLIER', 'Selected supplier is invalid or archived');
      }

      if (input.purchaseOrderId) await lockRows(tx, 'PurchaseOrder', [input.purchaseOrderId]);
      else {
        const ids = [...new Set(input.lines.map((l) => l.productId))];
        const found = await tx.product.count({ where: { id: { in: ids }, isArchived: false } });
        if (found !== ids.length) throw new AppError(400, 'INVALID_PRODUCT', 'One or more selected products are invalid or archived');
      }

      let po: { id: string; poNumber: string; supplierId: string; status: PurchaseOrderStatus; lines: Array<{ id: string; productId: string; orderedQty: number; receivedQty: number; discountAmount: number }> } | null = null;
      if (input.purchaseOrderId) {
        po = await tx.purchaseOrder.findUnique({
          where: { id: input.purchaseOrderId },
          include: { lines: true },
        });
        if (!po) throw new NotFoundError('Purchase order not found');
        if (po.supplierId !== input.supplierId) {
          throw new AppError(400, 'SUPPLIER_MISMATCH', 'Supplier does not match the linked purchase order');
        }
        if (po.status !== PurchaseOrderStatus.ORDERED && po.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED) {
          throw new AppError(400, 'INVALID_PO_STATUS', 'Goods can only be received against ORDERED or PARTIALLY_RECEIVED purchase orders');
        }
      }

      let subtotal = 0;
      let taxTotal = 0;
      let grandTotal = 0;
      const receiptLines: Array<{
        purchaseOrderLineId: string | null;
        productId: string;
        receivedQty: number;
        unitCost: number;
        taxRatePercent: number;
        taxAmount: number;
        lineTotal: number;
      }> = [];

      const pendingByPoLineId = new Map<string, number>();
      for (const line of input.lines) {
        if (!po && line.purchaseOrderLineId) {
          throw new AppError(400, 'PO_REQUIRED', 'Name the purchase order when receiving against one of its lines');
        }
        if (po && !line.purchaseOrderLineId) {
          throw new AppError(400, 'PO_LINE_REQUIRED', 'Each received line must reference a purchase order line');
        }
        let discountAmount = 0;
        if (po && line.purchaseOrderLineId) {
          const poLine = po.lines.find((pl) => pl.id === line.purchaseOrderLineId);
          if (!poLine) {
            throw new AppError(400, 'INVALID_PO_LINE', 'Purchase order line not found');
          }
          if (poLine.productId !== line.productId) {
            throw new AppError(400, 'PRODUCT_MISMATCH', 'Receipt line product does not match PO line product');
          }
          const nextPending = round3((pendingByPoLineId.get(line.purchaseOrderLineId) ?? 0) + line.receivedQty);
          pendingByPoLineId.set(line.purchaseOrderLineId, nextPending);
          const remaining = round3(Number(poLine.orderedQty) - Number(poLine.receivedQty));
          if (nextPending > remaining) {
            throw new AppError(
              400,
              'OVER_RECEIPT',
              `Cannot receive ${nextPending}; only ${remaining} remaining on this PO line`
            );
          }

          // Share of the PO line discount for this quantity. Taking the difference of
          // cumulative shares means partial receipts add up to the full discount.
          const shareUpTo = (qty: number) =>
            round2((Number(poLine.discountAmount) * qty) / Number(poLine.orderedQty));
          const receivedBefore = Number(poLine.receivedQty);
          discountAmount = Math.min(
            round2(shareUpTo(round3(receivedBefore + nextPending)) - shareUpTo(round3(receivedBefore + nextPending - line.receivedQty))),
            round2(line.receivedQty * line.unitCost)
          );
        }

        const calc = calculateLineAmounts({
          quantity: line.receivedQty,
          unitPrice: line.unitCost,
          discountAmount,
          taxRatePercent: line.taxRatePercent,
          isInterState: true,
        });

        subtotal = round2(subtotal + calc.taxableAmount);
        taxTotal = round2(taxTotal + calc.taxAmount);
        grandTotal = round2(grandTotal + calc.lineTotal);

        receiptLines.push({
          purchaseOrderLineId: line.purchaseOrderLineId ?? null,
          productId: line.productId,
          receivedQty: round3(line.receivedQty),
          unitCost: round2(line.unitCost),
          taxRatePercent: round2(line.taxRatePercent),
          taxAmount: calc.taxAmount,
          lineTotal: calc.lineTotal,
        });
      }

      const receiptNumber = await allocateNextNumber(tx, DocumentType.GOODS_RECEIPT);
      const receipt = await tx.goodsReceipt.create({
        data: {
          receiptNumber,
          purchaseOrderId: input.purchaseOrderId ?? null,
          supplierId: input.supplierId,
          receiptDate: new Date(input.receiptDate),
          supplierInvoiceRef: input.supplierInvoiceRef ?? '',
          status: 'CONFIRMED',
          subtotal,
          taxTotal,
          grandTotal,
          notes: input.notes ?? '',
          receivedById: req.auth!.userId,
          lines: { create: receiptLines },
        },
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          lines: true,
        },
      });

      // Increase stock atomically per line & update PO receivedQty
      for (const line of receiptLines) {
        await applyStockMovement(tx, {
          productId: line.productId,
          movementType: 'PURCHASE_RECEIPT',
          quantityDelta: line.receivedQty,
          referenceType: 'GoodsReceipt',
          referenceId: receipt.id,
          reason: `Goods receipt ${receiptNumber}${input.supplierInvoiceRef ? ` (Ref: ${input.supplierInvoiceRef})` : ''}`,
          actorUserId: req.auth!.userId,
        });

        if (line.purchaseOrderLineId) {
          await tx.purchaseOrderLine.updateMany({
            where: { id: line.purchaseOrderLineId },
            data: { receivedQty: { increment: line.receivedQty } },
          });
        }
      }

      // Recompute PO status
      if (po) {
        const refreshedLines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: po.id } });
        const allReceived = refreshedLines.every((l) => Number(l.receivedQty) >= Number(l.orderedQty));
        const anyReceived = refreshedLines.some((l) => Number(l.receivedQty) > 0);
        const nextStatus = allReceived
          ? PurchaseOrderStatus.RECEIVED
          : anyReceived
            ? PurchaseOrderStatus.PARTIALLY_RECEIVED
            : po.status;
        await tx.purchaseOrder.updateMany({ where: { id: po.id }, data: { status: nextStatus } });
      }

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'GOODS_RECEIPT_CONFIRMED',
          entityType: 'GoodsReceipt',
          entityId: receipt.id,
          metadata: {
            receiptNumber,
            purchaseOrderId: input.purchaseOrderId ?? null,
            grandTotal,
            lineCount: receiptLines.length,
          },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...receipt,
        receiptDate: receipt.receiptDate.toISOString().slice(0, 10),
        subtotal: Number(receipt.subtotal),
        taxTotal: Number(receipt.taxTotal),
        grandTotal: Number(receipt.grandTotal),
        paidAmount: Number(receipt.paidAmount),
      };
    });
  })
);
