import { Router } from 'express';
import { DocumentType, PaymentPostingStatus, Prisma, SalesInvoiceStatus } from '@prisma/client';
import { z } from 'zod';
import {
  cancelReasonSchema,
  createCustomerReceiptSchema,
  createSupplierPaymentSchema,
  PERMISSIONS,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { lockRows } from '../../lib/locks.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { executeIdempotent } from '../../lib/idempotency.js';
import { round2 } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { allocateNextNumber } from '../../lib/sequence.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const paymentsRouter = Router();
const uuidParam = z.string().uuid('Invalid identifier');

paymentsRouter.use(requireAuth);

function aggregateAllocationsByDocument(
  allocations: Array<{ documentId: string; allocatedAmount: number }>
): Array<{ documentId: string; allocatedAmount: number }> {
  const byDoc = new Map<string, number>();
  for (const alloc of allocations) {
    byDoc.set(alloc.documentId, round2((byDoc.get(alloc.documentId) ?? 0) + alloc.allocatedAmount));
  }
  return Array.from(byDoc.entries()).map(([documentId, allocatedAmount]) => ({ documentId, allocatedAmount }));
}

function computeInvoiceStatusAfterPayment(grandTotal: number, paidAmount: number, creditedAmount: number): SalesInvoiceStatus {
  const settled = round2(paidAmount + creditedAmount);
  if (settled >= round2(grandTotal)) return SalesInvoiceStatus.PAID;
  if (paidAmount > 0) return SalesInvoiceStatus.PARTIALLY_PAID;
  return SalesInvoiceStatus.ISSUED;
}

// --- Customer Receipts ---
paymentsRouter.get(
  '/receipts',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req, res) => {
    const customerId = typeof req.query.customerId === 'string' && req.query.customerId ? req.query.customerId : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerReceiptWhereInput = customerId ? { customerId } : {};

    const [rows, total] = await Promise.all([
      prisma.customerReceipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, code: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
          allocations: {
            include: {
              invoice: { select: { id: true, invoiceNumber: true, grandTotal: true } },
            },
          },
        },
      }),
      prisma.customerReceipt.count({ where }),
    ]);

    res.json({
      data: rows.map((r) => ({
        ...r,
        receiptDate: r.receiptDate.toISOString().slice(0, 10),
        amount: Number(r.amount),
        allocations: r.allocations.map((a) => ({
          id: a.id,
          invoiceId: a.invoiceId,
          allocatedAmount: Number(a.allocatedAmount),
          invoice: {
            ...a.invoice,
            grandTotal: Number(a.invoice.grandTotal),
          },
        })),
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

paymentsRouter.post(
  '/receipts',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  validateBody(createCustomerReceiptSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createCustomerReceiptSchema>;

    await executeIdempotent(req, res, 201, async (tx) => {
      const customer = await tx.customer.findUnique({ where: { id: input.customerId } });
      const method = await tx.paymentMethod.findUnique({ where: { id: input.paymentMethodId } });
      if (!customer || customer.isArchived) throw new AppError(400, 'INVALID_CUSTOMER', 'Invalid or archived customer');
      if (!method || method.isArchived) throw new AppError(400, 'INVALID_METHOD', 'Invalid payment method');

      const normalizedAllocs = aggregateAllocationsByDocument(input.allocations);
      const totalAllocated = round2(normalizedAllocs.reduce((s, a) => s + a.allocatedAmount, 0));
      if (totalAllocated > round2(input.amount)) {
        throw new AppError(400, 'OVER_ALLOCATED', 'Total allocated amount cannot exceed receipt amount');
      }

      const documentIds = normalizedAllocs.map((a) => a.documentId);
      await lockRows(tx, 'SalesInvoice', documentIds);
      const invoices = new Map(
        documentIds.length > 0 ? (await tx.salesInvoice.findMany({ where: { id: { in: documentIds } } })).map((i) => [i.id, i]) : []
      );
      for (const alloc of normalizedAllocs) {
        const inv = invoices.get(alloc.documentId);
        if (!inv || inv.customerId !== input.customerId) {
          throw new AppError(400, 'INVALID_INVOICE', 'Allocated invoice does not belong to this customer');
        }
        if (inv.status === SalesInvoiceStatus.DRAFT || inv.status === SalesInvoiceStatus.CANCELLED) {
          throw new AppError(400, 'INVALID_INVOICE_STATUS', 'Cannot allocate payment to DRAFT or CANCELLED invoice');
        }
        const due = round2(Number(inv.grandTotal) - Number(inv.paidAmount) - Number(inv.creditedAmount));
        if (round2(alloc.allocatedAmount) > due) {
          throw new AppError(
            400,
            'EXCEEDS_INVOICE_DUE',
            `Allocation ${alloc.allocatedAmount} exceeds remaining balance due (${due}) on ${inv.invoiceNumber}`
          );
        }
      }

      const receiptNumber = await allocateNextNumber(tx, DocumentType.RECEIPT);
      const receipt = await tx.customerReceipt.create({
        data: {
          receiptNumber,
          customerId: input.customerId,
          receiptDate: new Date(input.receiptDate),
          amount: round2(input.amount),
          paymentMethodId: input.paymentMethodId,
          reference: input.reference ?? '',
          notes: input.notes ?? '',
          status: PaymentPostingStatus.POSTED,
          createdById: req.auth!.userId,
          allocations: {
            create: normalizedAllocs.map((a) => ({
              invoiceId: a.documentId,
              allocatedAmount: a.allocatedAmount,
            })),
          },
        },
        include: {
          allocations: true,
        },
      });

      for (const alloc of normalizedAllocs) {
        const inv = invoices.get(alloc.documentId)!;
        const nextPaid = round2(Number(inv.paidAmount) + alloc.allocatedAmount);
        const nextStatus = computeInvoiceStatusAfterPayment(
          Number(inv.grandTotal),
          nextPaid,
          Number(inv.creditedAmount)
        );
        await tx.salesInvoice.updateMany({
          where: { id: inv.id },
          data: { paidAmount: nextPaid, status: nextStatus },
        });
      }

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'CUSTOMER_RECEIPT_POSTED',
          entityType: 'CustomerReceipt',
          entityId: receipt.id,
          metadata: { receiptNumber, customerId: input.customerId, amount: input.amount },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...receipt,
        customer: { id: customer.id, code: customer.code, name: customer.name },
        paymentMethod: { id: method.id, name: method.name },
        receiptDate: receipt.receiptDate.toISOString().slice(0, 10),
        amount: Number(receipt.amount),
        allocations: receipt.allocations.map((a) => ({ ...a, allocatedAmount: Number(a.allocatedAmount) })),
      };
    });
  })
);

paymentsRouter.post(
  '/receipts/:id/reverse',
  requirePermission(PERMISSIONS.PAYMENTS_REVERSE),
  validateBody(cancelReasonSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { reason } = req.body as { reason: string };

    await executeIdempotent(req, res, 200, async (tx) => {
      await lockRows(tx, 'CustomerReceipt', [id]);
      const receipt = await tx.customerReceipt.findUnique({
        where: { id },
        include: { allocations: true },
      });
      if (!receipt) throw new NotFoundError('Customer receipt not found');
      if (receipt.status === PaymentPostingStatus.REVERSED) {
        throw new AppError(400, 'ALREADY_REVERSED', 'Receipt has already been reversed');
      }

      await lockRows(tx, 'SalesInvoice', receipt.allocations.map((a) => a.invoiceId));
      for (const alloc of receipt.allocations) {
        const inv = await tx.salesInvoice.findUniqueOrThrow({ where: { id: alloc.invoiceId } });
        const nextPaid = Math.max(0, round2(Number(inv.paidAmount) - Number(alloc.allocatedAmount)));
        const nextStatus = computeInvoiceStatusAfterPayment(
          Number(inv.grandTotal),
          nextPaid,
          Number(inv.creditedAmount)
        );
        await tx.salesInvoice.updateMany({
          where: { id: inv.id },
          data: { paidAmount: nextPaid, status: nextStatus },
        });
      }

      const reversed = await tx.customerReceipt.update({
        where: { id },
        data: { status: PaymentPostingStatus.REVERSED, reversalReason: reason },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'CUSTOMER_RECEIPT_REVERSED',
          entityType: 'CustomerReceipt',
          entityId: reversed.id,
          metadata: { receiptNumber: reversed.receiptNumber, reason },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...reversed,
        receiptDate: reversed.receiptDate.toISOString().slice(0, 10),
        amount: Number(reversed.amount),
      };
    });
  })
);

// --- Supplier Payments ---
paymentsRouter.get(
  '/supplier-payments',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req, res) => {
    const supplierId = typeof req.query.supplierId === 'string' && req.query.supplierId ? req.query.supplierId : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SupplierPaymentWhereInput = supplierId ? { supplierId } : {};

    const [rows, total] = await Promise.all([
      prisma.supplierPayment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, code: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
          allocations: {
            include: {
              goodsReceipt: { select: { id: true, receiptNumber: true, grandTotal: true } },
            },
          },
        },
      }),
      prisma.supplierPayment.count({ where }),
    ]);

    res.json({
      data: rows.map((p) => ({
        ...p,
        paymentDate: p.paymentDate.toISOString().slice(0, 10),
        amount: Number(p.amount),
        allocations: p.allocations.map((a) => ({
          id: a.id,
          goodsReceiptId: a.goodsReceiptId,
          allocatedAmount: Number(a.allocatedAmount),
          goodsReceipt: {
            ...a.goodsReceipt,
            grandTotal: Number(a.goodsReceipt.grandTotal),
          },
        })),
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

paymentsRouter.post(
  '/supplier-payments',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  validateBody(createSupplierPaymentSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createSupplierPaymentSchema>;

    await executeIdempotent(req, res, 201, async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: input.supplierId } });
      const method = await tx.paymentMethod.findUnique({ where: { id: input.paymentMethodId } });
      if (!supplier || supplier.isArchived) throw new AppError(400, 'INVALID_SUPPLIER', 'Invalid or archived supplier');
      if (!method || method.isArchived) throw new AppError(400, 'INVALID_METHOD', 'Invalid payment method');

      const normalizedAllocs = aggregateAllocationsByDocument(input.allocations);
      const totalAllocated = round2(normalizedAllocs.reduce((s, a) => s + a.allocatedAmount, 0));
      if (totalAllocated > round2(input.amount)) {
        throw new AppError(400, 'OVER_ALLOCATED', 'Total allocated amount cannot exceed payment amount');
      }

      const documentIds = normalizedAllocs.map((a) => a.documentId);
      await lockRows(tx, 'GoodsReceipt', documentIds);
      const bills = new Map(
        documentIds.length > 0 ? (await tx.goodsReceipt.findMany({ where: { id: { in: documentIds } } })).map((g) => [g.id, g]) : []
      );
      for (const alloc of normalizedAllocs) {
        const gr = bills.get(alloc.documentId);
        if (!gr || gr.supplierId !== input.supplierId || gr.status !== 'CONFIRMED') {
          throw new AppError(400, 'INVALID_GOODS_RECEIPT', 'Allocated goods receipt is invalid for this supplier');
        }
        const due = round2(Number(gr.grandTotal) - Number(gr.paidAmount));
        if (round2(alloc.allocatedAmount) > due) {
          throw new AppError(
            400,
            'EXCEEDS_BILL_DUE',
            `Allocation ${alloc.allocatedAmount} exceeds remaining balance (${due}) on ${gr.receiptNumber}`
          );
        }
      }

      const paymentNumber = await allocateNextNumber(tx, DocumentType.PAYMENT);
      const payment = await tx.supplierPayment.create({
        data: {
          paymentNumber,
          supplierId: input.supplierId,
          paymentDate: new Date(input.paymentDate),
          amount: round2(input.amount),
          paymentMethodId: input.paymentMethodId,
          reference: input.reference ?? '',
          notes: input.notes ?? '',
          status: PaymentPostingStatus.POSTED,
          createdById: req.auth!.userId,
          allocations: {
            create: normalizedAllocs.map((a) => ({
              goodsReceiptId: a.documentId,
              allocatedAmount: a.allocatedAmount,
            })),
          },
        },
        include: {
          allocations: true,
        },
      });

      for (const alloc of normalizedAllocs) {
        await tx.goodsReceipt.updateMany({
          where: { id: alloc.documentId },
          data: { paidAmount: { increment: round2(alloc.allocatedAmount) } },
        });
      }

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SUPPLIER_PAYMENT_POSTED',
          entityType: 'SupplierPayment',
          entityId: payment.id,
          metadata: { paymentNumber, supplierId: input.supplierId, amount: input.amount },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...payment,
        supplier: { id: supplier.id, code: supplier.code, name: supplier.name },
        paymentMethod: { id: method.id, name: method.name },
        paymentDate: payment.paymentDate.toISOString().slice(0, 10),
        amount: Number(payment.amount),
        allocations: payment.allocations.map((a) => ({ ...a, allocatedAmount: Number(a.allocatedAmount) })),
      };
    });
  })
);

paymentsRouter.post(
  '/supplier-payments/:id/reverse',
  requirePermission(PERMISSIONS.PAYMENTS_REVERSE),
  validateBody(cancelReasonSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { reason } = req.body as { reason: string };

    await executeIdempotent(req, res, 200, async (tx) => {
      await lockRows(tx, 'SupplierPayment', [id]);
      const payment = await tx.supplierPayment.findUnique({
        where: { id },
        include: { allocations: true },
      });
      if (!payment) throw new NotFoundError('Supplier payment not found');
      if (payment.status === PaymentPostingStatus.REVERSED) {
        throw new AppError(400, 'ALREADY_REVERSED', 'Payment has already been reversed');
      }

      await lockRows(tx, 'GoodsReceipt', payment.allocations.map((a) => a.goodsReceiptId));
      for (const alloc of payment.allocations) {
        const gr = await tx.goodsReceipt.findUniqueOrThrow({ where: { id: alloc.goodsReceiptId } });
        const nextPaid = Math.max(0, round2(Number(gr.paidAmount) - Number(alloc.allocatedAmount)));
        await tx.goodsReceipt.updateMany({
          where: { id: gr.id },
          data: { paidAmount: nextPaid },
        });
      }

      const reversed = await tx.supplierPayment.update({
        where: { id },
        data: { status: PaymentPostingStatus.REVERSED, reversalReason: reason },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SUPPLIER_PAYMENT_REVERSED',
          entityType: 'SupplierPayment',
          entityId: reversed.id,
          metadata: { paymentNumber: reversed.paymentNumber, reason },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...reversed,
        paymentDate: reversed.paymentDate.toISOString().slice(0, 10),
        amount: Number(reversed.amount),
      };
    });
  })
);
