import { Router } from 'express';
import { DocumentType, Prisma, SalesInvoiceStatus } from '@prisma/client';
import { z } from 'zod';
import {
  cancelReasonSchema,
  createCreditNoteSchema,
  createSalesInvoiceSchema,
  PERMISSIONS,
  updateSalesInvoiceSchema,
  inOrder,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { businessToday } from '../../lib/businessDate.js';
import { readSort } from '../../lib/sort.js';
import { lockRows } from '../../lib/locks.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { executeIdempotent } from '../../lib/idempotency.js';
import { calculateLineAmounts, computeRoundOff, round2, round3 } from '../../lib/money.js';
import { streamInvoicePdf } from '../../lib/pdf.js';
import { getBusiness, withoutGst } from '../../lib/business.js';
import { prisma } from '../../lib/prisma.js';
import { allocateNextNumber } from '../../lib/sequence.js';
import { applyStockMovement } from '../../lib/stock.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const salesRouter = Router();
const uuidParam = z.string().uuid('Invalid identifier');

salesRouter.use(requireAuth);

function computeInvoiceDisplayStatus(status: SalesInvoiceStatus, dueDate: Date | null): boolean {
  if (!dueDate) return false;
  if (status !== SalesInvoiceStatus.ISSUED && status !== SalesInvoiceStatus.PARTIALLY_PAID) return false;
  return dueDate < businessToday();
}

function serializeInvoice(inv: {
  id: string;
  invoiceNumber: string | null;
  customerId: string;
  invoiceDate: Date;
  dueDate: Date | null;
  status: SalesInvoiceStatus;
  isInterState: boolean;
  subtotal: number;
  discountTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  creditedAmount: number;
  notes: string;
  cancelledReason: string;
  finalizedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  customer?: { id: string; code: string; name: string; gstin?: string; stateCode?: string };
  lines?: Array<{
    id: string;
    productId: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    taxRatePercent: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    lineTotal: number;
    product?: { id: string; sku: string; name: string; hsnCode?: string; currentStock?: number; unit?: { symbol: string } };
  }>;
}) {
  const grandTotal = Number(inv.grandTotal);
  const paidAmount = Number(inv.paidAmount);
  const creditedAmount = Number(inv.creditedAmount);
  const balanceDue = inv.status === SalesInvoiceStatus.CANCELLED ? 0 : Math.max(0, round2(grandTotal - paidAmount - creditedAmount));

  return {
    ...inv,
    invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
    dueDate: inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : null,
    isOverdue: computeInvoiceDisplayStatus(inv.status, inv.dueDate),
    subtotal: Number(inv.subtotal),
    discountTotal: Number(inv.discountTotal),
    cgstTotal: Number(inv.cgstTotal),
    sgstTotal: Number(inv.sgstTotal),
    igstTotal: Number(inv.igstTotal),
    roundOff: Number(inv.roundOff),
    grandTotal,
    paidAmount,
    creditedAmount,
    balanceDue,
    ...(inv.lines
      ? {
          lines: inv.lines.map((l) => ({
            ...l,
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
            discountAmount: Number(l.discountAmount),
            taxRatePercent: Number(l.taxRatePercent),
            cgstAmount: Number(l.cgstAmount),
            sgstAmount: Number(l.sgstAmount),
            igstAmount: Number(l.igstAmount),
            lineTotal: Number(l.lineTotal),
            ...(l.product
              ? {
                  product: {
                    ...l.product,
                    ...(l.product.currentStock !== undefined ? { currentStock: Number(l.product.currentStock) } : {}),
                  },
                }
              : {}),
          })),
        }
      : {}),
  };
}

function requireDatesInOrder(invoiceDate: string, dueDate?: string): void {
  if (!inOrder(invoiceDate, dueDate)) throw new AppError(400, 'INVALID_DUE_DATE', 'The due date cannot be before the invoice date');
}

async function requireSellableProducts(lines: Array<{ productId: string }>): Promise<void> {
  const ids = [...new Set(lines.map((l) => l.productId))];
  const found = await prisma.product.count({ where: { id: { in: ids }, isArchived: false, isActive: true } });
  if (found !== ids.length) throw new AppError(400, 'INVALID_PRODUCT', 'One or more selected products are inactive or archived');
}

function buildInvoiceTotals(
  lines: z.infer<typeof createSalesInvoiceSchema>['lines'],
  isInterState: boolean,
  enableRoundOff: boolean
) {
  let subtotal = 0;
  let discountTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  let rawGrand = 0;

  const computedLines = lines.map((line) => {
    const calc = calculateLineAmounts({
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      discountAmount: line.discountAmount ?? 0,
      taxRatePercent: line.taxRatePercent,
      isInterState,
    });
    subtotal = round2(subtotal + calc.taxableAmount);
    discountTotal = round2(discountTotal + calc.discountAmount);
    cgstTotal = round2(cgstTotal + calc.cgstAmount);
    sgstTotal = round2(sgstTotal + calc.sgstAmount);
    igstTotal = round2(igstTotal + calc.igstAmount);
    rawGrand = round2(rawGrand + calc.lineTotal);

    return {
      productId: line.productId,
      description: line.description ?? '',
      quantity: round3(line.quantity),
      unitPrice: round2(line.unitPrice),
      discountAmount: calc.discountAmount,
      taxRatePercent: round2(line.taxRatePercent),
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      igstAmount: calc.igstAmount,
      lineTotal: calc.lineTotal,
    };
  });

  const { roundOff, grandTotal } = computeRoundOff(rawGrand, enableRoundOff);
  return { computedLines, subtotal, discountTotal, cgstTotal, sgstTotal, igstTotal, roundOff, grandTotal };
}

salesRouter.get(
  '/invoices',
  requirePermission(PERMISSIONS.SALES_VIEW),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const statusParam = typeof req.query.status === 'string' ? req.query.status : '';
    const customerId = typeof req.query.customerId === 'string' && req.query.customerId ? req.query.customerId : undefined;
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SalesInvoiceWhereInput = {
      ...(customerId ? { customerId } : {}),
      ...(statusParam === 'OVERDUE'
        ? {
            status: { in: [SalesInvoiceStatus.ISSUED, SalesInvoiceStatus.PARTIALLY_PAID] },
            dueDate: { lt: businessToday() },
          }
        : statusParam
          ? { status: statusParam as SalesInvoiceStatus }
          : {}),
      ...(from || to
        ? {
            invoiceDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.salesInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: readSort<Prisma.SalesInvoiceOrderByWithRelationInput>(req, {
          number: (dir) => ({ invoiceNumber: dir }),
          date: (dir) => ({ invoiceDate: dir }),
          customer: (dir) => ({ customer: { name: dir } }),
          status: (dir) => ({ status: dir }),
          total: (dir) => ({ grandTotal: dir }),
        }, [{ createdAt: 'desc' }]),
        include: {
          customer: { select: { id: true, code: true, name: true, stateCode: true, gstin: true } },
        },
      }),
      prisma.salesInvoice.count({ where }),
    ]);

    res.json({
      data: rows.map(serializeInvoice),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

salesRouter.get(
  '/invoices/:id',
  requirePermission(PERMISSIONS.SALES_VIEW),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, code: true, name: true, phone: true, address: true, stateCode: true, gstin: true } },
        lines: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                hsnCode: true,
                currentStock: true,
                unit: { select: { symbol: true } },
              },
            },
          },
        },
        creditNotes: {
          orderBy: { createdAt: 'desc' },
          include: { lines: true },
        },
        allocations: {
          include: {
            receipt: { select: { id: true, receiptNumber: true, receiptDate: true, status: true } },
          },
        },
      },
    });
    if (!invoice) throw new NotFoundError('Sales invoice not found');

    const creditedQtyByLine = new Map<string, number>();
    for (const cn of invoice.creditNotes) {
      for (const l of cn.lines) {
        creditedQtyByLine.set(l.invoiceLineId, round3((creditedQtyByLine.get(l.invoiceLineId) ?? 0) + Number(l.quantity)));
      }
    }

    const baseSerialized = serializeInvoice(invoice);
    res.json({
      data: {
        ...baseSerialized,
        lines: baseSerialized.lines?.map((l) => {
          const creditedQty = creditedQtyByLine.get(l.id) ?? 0;
          return {
            ...l,
            creditedQty,
            remainingCreditQty: Math.max(0, round3(Number(l.quantity) - creditedQty)),
          };
        }),
        creditNotes: invoice.creditNotes.map((cn) => ({
          ...cn,
          issueDate: cn.issueDate.toISOString().slice(0, 10),
          subtotal: Number(cn.subtotal),
          cgstTotal: Number(cn.cgstTotal),
          sgstTotal: Number(cn.sgstTotal),
          igstTotal: Number(cn.igstTotal),
          grandTotal: Number(cn.grandTotal),
          lines: cn.lines.map((l) => ({
            ...l,
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
            taxRatePercent: Number(l.taxRatePercent),
            lineTotal: Number(l.lineTotal),
          })),
        })),
        allocations: invoice.allocations.map((a) => ({
          id: a.id,
          allocatedAmount: Number(a.allocatedAmount),
          receipt: {
            ...a.receipt,
            receiptDate: a.receipt.receiptDate.toISOString().slice(0, 10),
          },
        })),
      },
    });
  })
);

salesRouter.post(
  '/invoices',
  requirePermission(PERMISSIONS.SALES_MANAGE),
  validateBody(createSalesInvoiceSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createSalesInvoiceSchema>;

    const [customer, settings] = await Promise.all([
      prisma.customer.findUnique({ where: { id: input.customerId } }),
      getBusiness(),
    ]);

    if (!customer || customer.isArchived) {
      throw new AppError(400, 'INVALID_CUSTOMER', 'Selected customer is invalid or archived');
    }

    requireDatesInOrder(input.invoiceDate, input.dueDate);
    await requireSellableProducts(input.lines);

    const gstInvoice = settings.gstRegistered;
    const isInterState = Boolean(
      gstInvoice && settings.stateCode && customer.stateCode && settings.stateCode !== customer.stateCode
    );
    const calc = buildInvoiceTotals(withoutGst(input.lines, gstInvoice), isInterState, settings.enableRoundOff);

    const created = await prisma.$transaction(async (tx) => {
      const inv = await tx.salesInvoice.create({
        data: {
          customerId: input.customerId,
          invoiceDate: new Date(input.invoiceDate),
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          status: SalesInvoiceStatus.DRAFT,
          isInterState,
          gstInvoice,
          subtotal: calc.subtotal,
          discountTotal: calc.discountTotal,
          cgstTotal: calc.cgstTotal,
          sgstTotal: calc.sgstTotal,
          igstTotal: calc.igstTotal,
          roundOff: calc.roundOff,
          grandTotal: calc.grandTotal,
          notes: input.notes ?? '',
          createdById: req.auth!.userId,
          lines: { create: calc.computedLines },
        },
        include: {
          customer: { select: { id: true, code: true, name: true, stateCode: true, gstin: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, name: true, hsnCode: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SALES_INVOICE_DRAFT_CREATED',
          entityType: 'SalesInvoice',
          entityId: inv.id,
          metadata: { customerId: inv.customerId, grandTotal: calc.grandTotal },
          ipAddress: req.ip,
        },
        tx
      );

      return inv;
    });

    res.status(201).json({ data: serializeInvoice(created) });
  })
);

salesRouter.patch(
  '/invoices/:id',
  requirePermission(PERMISSIONS.SALES_MANAGE),
  validateBody(updateSalesInvoiceSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const input = req.body as z.infer<typeof updateSalesInvoiceSchema>;

    const existing = await prisma.salesInvoice.findUnique({ where: { id }, include: { lines: true } });
    if (!existing) throw new NotFoundError('Sales invoice not found');
    if (existing.status !== SalesInvoiceStatus.DRAFT) {
      throw new AppError(400, 'INVOICE_IMMUTABLE', 'Only DRAFT invoices can be edited; use credit notes or cancellation for finalized invoices');
    }

    const customerId = input.customerId ?? existing.customerId;
    const [customer, settings] = await Promise.all([
      prisma.customer.findUnique({ where: { id: customerId } }),
      getBusiness(),
    ]);
    if (!customer || customer.isArchived) {
      throw new AppError(400, 'INVALID_CUSTOMER', 'Selected customer is invalid or archived');
    }

    requireDatesInOrder(
      input.invoiceDate ?? existing.invoiceDate.toISOString().slice(0, 10),
      input.dueDate ?? existing.dueDate?.toISOString().slice(0, 10)
    );
    if (input.lines) await requireSellableProducts(input.lines);

    const gstInvoice = settings.gstRegistered;
    const isInterState = Boolean(
      gstInvoice && settings.stateCode && customer.stateCode && settings.stateCode !== customer.stateCode
    );

    const linesToCalc =
      input.lines ??
      existing.lines.map((l) => ({
        productId: l.productId,
        description: l.description,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        discountAmount: Number(l.discountAmount),
        taxRatePercent: Number(l.taxRatePercent),
      }));

    const calc = buildInvoiceTotals(withoutGst(linesToCalc, gstInvoice), isInterState, settings.enableRoundOff);

    const updated = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'SalesInvoice', [id]);
      const current = await tx.salesInvoice.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (current.status !== SalesInvoiceStatus.DRAFT) {
        throw new AppError(400, 'INVOICE_IMMUTABLE', 'Only DRAFT invoices can be edited');
      }
      await tx.salesInvoiceLine.deleteMany({ where: { invoiceId: id } });
      const inv = await tx.salesInvoice.update({
        where: { id },
        data: {
          customerId,
          ...(input.invoiceDate ? { invoiceDate: new Date(input.invoiceDate) } : {}),
          ...(input.dueDate !== undefined ? { dueDate: input.dueDate ? new Date(input.dueDate) : null } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          isInterState,
          gstInvoice,
          subtotal: calc.subtotal,
          discountTotal: calc.discountTotal,
          cgstTotal: calc.cgstTotal,
          sgstTotal: calc.sgstTotal,
          igstTotal: calc.igstTotal,
          roundOff: calc.roundOff,
          grandTotal: calc.grandTotal,
          lines: { create: calc.computedLines },
        },
        include: {
          customer: { select: { id: true, code: true, name: true, stateCode: true, gstin: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, name: true, hsnCode: true, unit: { select: { symbol: true } } } },
            },
          },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SALES_INVOICE_DRAFT_UPDATED',
          entityType: 'SalesInvoice',
          entityId: inv.id,
          metadata: { grandTotal: calc.grandTotal },
          ipAddress: req.ip,
        },
        tx
      );

      return inv;
    });

    res.json({ data: serializeInvoice(updated) });
  })
);

salesRouter.post(
  '/invoices/:id/finalize',
  requirePermission(PERMISSIONS.SALES_FINALIZE),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);

    await executeIdempotent(req, res, 200, async (tx) => {
      await lockRows(tx, 'SalesInvoice', [id]);
      const invoice = await tx.salesInvoice.findUnique({
        where: { id },
        include: {
          lines: {
            include: {
              product: {
                select: { id: true, sku: true, name: true, hsnCode: true, isActive: true, isArchived: true, unit: { select: { symbol: true } } },
              },
            },
          },
          customer: { select: { id: true, code: true, name: true, stateCode: true, gstin: true, isArchived: true } },
        },
      });
      if (!invoice) throw new NotFoundError('Sales invoice not found');
      if (invoice.status !== SalesInvoiceStatus.DRAFT) {
        throw new AppError(400, 'ALREADY_FINALIZED', 'Only DRAFT invoices can be finalized');
      }
      if (invoice.customer.isArchived) {
        throw new AppError(400, 'INVALID_CUSTOMER', 'Cannot finalize an invoice for an archived customer');
      }
      if (invoice.lines.length === 0) {
        throw new AppError(400, 'EMPTY_INVOICE', 'Invoice must contain at least one line item');
      }
      for (const line of invoice.lines) {
        if (line.product.isArchived || !line.product.isActive) {
          throw new AppError(400, 'INVALID_PRODUCT', `Product ${line.product.sku} is inactive or archived`);
        }
      }

      // GST was switched on or off after this draft was saved, so its totals are out of date.
      if (invoice.gstInvoice !== (await getBusiness(tx)).gstRegistered) {
        throw new AppError(400, 'GST_CHANGED', 'Your GST setting changed after this draft was saved. Edit the draft, check the tax and save it again.');
      }

      const invoiceNumber = await allocateNextNumber(tx, DocumentType.INVOICE);

      for (const line of invoice.lines) {
        await applyStockMovement(tx, {
          productId: line.productId,
          movementType: 'SALES_ISSUE',
          quantityDelta: -Number(line.quantity),
          referenceType: 'SalesInvoice',
          referenceId: invoice.id,
          reason: `Sales invoice ${invoiceNumber}`,
          actorUserId: req.auth!.userId,
        });
      }

      const changes = {
        invoiceNumber,
        status: SalesInvoiceStatus.ISSUED,
        finalizedById: req.auth!.userId,
        finalizedAt: new Date(),
      };
      await tx.salesInvoice.updateMany({ where: { id }, data: changes });
      const finalized = { ...invoice, ...changes };

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SALES_INVOICE_FINALIZED',
          entityType: 'SalesInvoice',
          entityId: finalized.id,
          metadata: { invoiceNumber, grandTotal: Number(finalized.grandTotal) },
          ipAddress: req.ip,
        },
        tx
      );

      return serializeInvoice(finalized);
    });
  })
);

salesRouter.post(
  '/invoices/:id/cancel',
  requirePermission(PERMISSIONS.SALES_CANCEL),
  validateBody(cancelReasonSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { reason } = req.body as { reason: string };

    await executeIdempotent(req, res, 200, async (tx) => {
      await lockRows(tx, 'SalesInvoice', [id]);
      const invoice = await tx.salesInvoice.findUnique({
        where: { id },
        include: { lines: true },
      });
      if (!invoice) throw new NotFoundError('Sales invoice not found');
      if (invoice.status === SalesInvoiceStatus.CANCELLED) {
        throw new AppError(400, 'ALREADY_CANCELLED', 'Invoice is already cancelled');
      }
      if (Number(invoice.paidAmount) > 0) {
        throw new AppError(400, 'HAS_PAYMENTS', 'Reverse allocated customer receipts before cancelling this invoice');
      }
      if (Number(invoice.creditedAmount) > 0) {
        throw new AppError(400, 'HAS_CREDIT_NOTES', 'Cannot cancel an invoice that already has credit notes');
      }

      if (invoice.status !== SalesInvoiceStatus.DRAFT) {
        for (const line of invoice.lines) {
          await applyStockMovement(tx, {
            productId: line.productId,
            movementType: 'SALES_RETURN',
            quantityDelta: Number(line.quantity),
            referenceType: 'SalesInvoiceCancel',
            referenceId: invoice.id,
            reason: `Cancelled invoice ${invoice.invoiceNumber}: ${reason}`,
            actorUserId: req.auth!.userId,
          });
        }
      }

      const cancelled = await tx.salesInvoice.update({
        where: { id },
        data: { status: SalesInvoiceStatus.CANCELLED, cancelledReason: reason },
        include: {
          customer: { select: { id: true, code: true, name: true, stateCode: true, gstin: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SALES_INVOICE_CANCELLED',
          entityType: 'SalesInvoice',
          entityId: cancelled.id,
          metadata: { invoiceNumber: cancelled.invoiceNumber, reason },
          ipAddress: req.ip,
        },
        tx
      );

      return serializeInvoice(cancelled);
    });
  })
);

salesRouter.get(
  '/invoices/:id/pdf',
  requirePermission(PERMISSIONS.SALES_VIEW),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const [invoice, settings] = await Promise.all([
      prisma.salesInvoice.findUnique({
        where: { id },
        include: {
          customer: true,
          lines: {
            include: {
              product: { include: { unit: true } },
            },
          },
        },
      }),
      getBusiness(),
    ]);

    if (!invoice) throw new NotFoundError('Sales invoice not found');
    if (invoice.status === SalesInvoiceStatus.DRAFT || !invoice.invoiceNumber) {
      throw new AppError(400, 'DRAFT_NO_PDF', 'Finalize the invoice before downloading the PDF');
    }

    streamInvoicePdf(res, {
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      invoiceDate: invoice.invoiceDate,
      dueDate: invoice.dueDate,
      isInterState: invoice.isInterState,
      gstInvoice: invoice.gstInvoice,
      subtotal: Number(invoice.subtotal),
      discountTotal: Number(invoice.discountTotal),
      cgstTotal: Number(invoice.cgstTotal),
      sgstTotal: Number(invoice.sgstTotal),
      igstTotal: Number(invoice.igstTotal),
      roundOff: Number(invoice.roundOff),
      grandTotal: Number(invoice.grandTotal),
      paidAmount: Number(invoice.paidAmount),
      creditedAmount: Number(invoice.creditedAmount),
      notes: invoice.notes,
      business: {
        businessName: settings.businessName,
        legalName: settings.legalName,
        gstin: settings.gstin,
        stateCode: settings.stateCode,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        logoUrl: settings.logoUrl,
        invoiceFooter: settings.invoiceFooter,
      },
      customer: {
        name: invoice.customer.name,
        address: invoice.customer.address,
        phone: invoice.customer.phone,
        email: invoice.customer.email,
        gstin: invoice.customer.gstin,
        stateCode: invoice.customer.stateCode,
      },
      lines: invoice.lines.map((l) => ({
        sku: l.product.sku,
        name: l.product.name,
        hsnCode: l.product.hsnCode,
        unitSymbol: l.product.unit.symbol,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        discountAmount: Number(l.discountAmount),
        taxRatePercent: Number(l.taxRatePercent),
        cgstAmount: Number(l.cgstAmount),
        sgstAmount: Number(l.sgstAmount),
        igstAmount: Number(l.igstAmount),
        lineTotal: Number(l.lineTotal),
      })),
    });
  })
);

// Credit Notes
salesRouter.get(
  '/credit-notes',
  requirePermission(PERMISSIONS.SALES_VIEW),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.creditNote.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, code: true, name: true } },
          salesInvoice: { select: { id: true, invoiceNumber: true } },
        },
      }),
      prisma.creditNote.count(),
    ]);

    res.json({
      data: rows.map((cn) => ({
        ...cn,
        issueDate: cn.issueDate.toISOString().slice(0, 10),
        subtotal: Number(cn.subtotal),
        cgstTotal: Number(cn.cgstTotal),
        sgstTotal: Number(cn.sgstTotal),
        igstTotal: Number(cn.igstTotal),
        grandTotal: Number(cn.grandTotal),
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

salesRouter.post(
  '/credit-notes',
  requirePermission(PERMISSIONS.SALES_CREDIT_NOTE),
  validateBody(createCreditNoteSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createCreditNoteSchema>;

    await executeIdempotent(req, res, 201, async (tx) => {
      await lockRows(tx, 'SalesInvoice', [input.salesInvoiceId]);
      const invoice = await tx.salesInvoice.findUnique({
        where: { id: input.salesInvoiceId },
        include: {
          lines: { include: { creditNoteLines: true } },
        },
      });
      if (!invoice) throw new NotFoundError('Sales invoice not found');
      if (invoice.status === SalesInvoiceStatus.DRAFT || invoice.status === SalesInvoiceStatus.CANCELLED) {
        throw new AppError(400, 'INVALID_INVOICE_STATUS', 'Credit notes can only be issued against finalized invoices');
      }

      let subtotal = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      let grandTotal = 0;

      const cnLines: Array<{
        invoiceLineId: string;
        productId: string;
        quantity: number;
        unitPrice: number;
        taxRatePercent: number;
        cgstAmount: number;
        sgstAmount: number;
        igstAmount: number;
        lineTotal: number;
      }> = [];

      const requestedQty = new Map<string, number>();
      for (const l of input.lines) {
        requestedQty.set(l.invoiceLineId, round3((requestedQty.get(l.invoiceLineId) ?? 0) + l.quantity));
      }

      for (const [invoiceLineId, quantity] of requestedQty) {
        const reqLine = { invoiceLineId, quantity };
        const invLine = invoice.lines.find((l) => l.id === reqLine.invoiceLineId);
        if (!invLine) throw new AppError(400, 'INVALID_INVOICE_LINE', 'Invoice line not found');

        const alreadyCreditedQty = invLine.creditNoteLines.reduce((sum, c) => sum + Number(c.quantity), 0);
        const remainingQty = round3(Number(invLine.quantity) - alreadyCreditedQty);
        if (reqLine.quantity > remainingQty) {
          throw new AppError(
            400,
            'OVER_CREDIT_QTY',
            `Cannot credit ${reqLine.quantity} units; only ${remainingQty} remaining on this line`
          );
        }

        const lineQty = Number(invLine.quantity);
        const netUnitPrice = round2(
          (lineQty * Number(invLine.unitPrice) - Number(invLine.discountAmount)) / lineQty
        );
        const calc = calculateLineAmounts({
          quantity: reqLine.quantity,
          unitPrice: netUnitPrice,
          discountAmount: 0,
          taxRatePercent: Number(invLine.taxRatePercent),
          isInterState: invoice.isInterState,
        });

        subtotal = round2(subtotal + calc.taxableAmount);
        cgstTotal = round2(cgstTotal + calc.cgstAmount);
        sgstTotal = round2(sgstTotal + calc.sgstAmount);
        igstTotal = round2(igstTotal + calc.igstAmount);
        grandTotal = round2(grandTotal + calc.lineTotal);

        cnLines.push({
          invoiceLineId: invLine.id,
          productId: invLine.productId,
          quantity: round3(reqLine.quantity),
          unitPrice: netUnitPrice,
          taxRatePercent: Number(invLine.taxRatePercent),
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          igstAmount: calc.igstAmount,
          lineTotal: calc.lineTotal,
        });
      }

      const creditsEverything = invoice.lines.every((l) => {
        const credited = l.creditNoteLines.reduce((sum, c) => sum + Number(c.quantity), 0);
        return round3(credited + (requestedQty.get(l.id) ?? 0)) >= Number(l.quantity);
      });
      const nextCredited = round2(Number(invoice.creditedAmount) + grandTotal);
      if (creditsEverything || nextCredited > Number(invoice.grandTotal)) {
        grandTotal = round2(Number(invoice.grandTotal) - Number(invoice.creditedAmount));
      }

      const creditNoteNumber = await allocateNextNumber(tx, DocumentType.CREDIT_NOTE);
      const cn = await tx.creditNote.create({
        data: {
          creditNoteNumber,
          salesInvoiceId: invoice.id,
          customerId: invoice.customerId,
          issueDate: new Date(input.issueDate),
          reason: input.reason,
          restockItems: input.restockItems,
          subtotal,
          cgstTotal,
          sgstTotal,
          igstTotal,
          grandTotal,
          createdById: req.auth!.userId,
          lines: { create: cnLines },
        },
        include: { lines: true },
      });

      if (input.restockItems) {
        for (const l of cnLines) {
          await applyStockMovement(tx, {
            productId: l.productId,
            movementType: 'SALES_RETURN',
            quantityDelta: l.quantity,
            referenceType: 'CreditNote',
            referenceId: cn.id,
            reason: `Credit note ${creditNoteNumber}: ${input.reason}`,
            actorUserId: req.auth!.userId,
          });
        }
      }

      const finalCreditedAmount = round2(Number(invoice.creditedAmount) + grandTotal);
      const totalSettled = round2(Number(invoice.paidAmount) + finalCreditedAmount);
      const nextStatus =
        totalSettled >= Number(invoice.grandTotal)
          ? SalesInvoiceStatus.PAID
          : Number(invoice.paidAmount) > 0
            ? SalesInvoiceStatus.PARTIALLY_PAID
            : SalesInvoiceStatus.ISSUED;

      await tx.salesInvoice.updateMany({
        where: { id: invoice.id },
        data: {
          creditedAmount: finalCreditedAmount,
          status: nextStatus,
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'CREDIT_NOTE_ISSUED',
          entityType: 'CreditNote',
          entityId: cn.id,
          metadata: {
            creditNoteNumber,
            salesInvoiceId: invoice.id,
            grandTotal,
            restockItems: input.restockItems,
          },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...cn,
        issueDate: cn.issueDate.toISOString().slice(0, 10),
        subtotal: Number(cn.subtotal),
        cgstTotal: Number(cn.cgstTotal),
        sgstTotal: Number(cn.sgstTotal),
        igstTotal: Number(cn.igstTotal),
        grandTotal: Number(cn.grandTotal),
      };
    });
  })
);
