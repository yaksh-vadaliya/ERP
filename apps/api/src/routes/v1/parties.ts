import { Router } from 'express';
import { DocumentType, Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  archiveToggleSchema,
  createCustomerSchema,
  updateCustomerSchema,
  type PermissionKey,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { readSort } from '../../lib/sort.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { getCustomerBalances, getSupplierBalances } from '../../lib/ledger.js';
import { round2 } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { allocateNextNumber } from '../../lib/sequence.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

interface PartyRecord {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  stateCode: string;
  gstin: string;
  notes: string;
  openingBalance: number;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface PartyRouterConfig {
  entityType: 'Customer' | 'Supplier';
  docType: DocumentType;
  viewPermission: PermissionKey;
  managePermission: PermissionKey;
}

function serializeParty(row: PartyRecord) {
  return {
    ...row,
    openingBalance: Number(row.openingBalance),
  };
}

export function createPartyRouter(config: PartyRouterConfig): Router {
  const router = Router();
  const uuidParam = z.string().uuid(`Invalid ${config.entityType.toLowerCase()} id`);
  const getDelegate = (client: Prisma.TransactionClient | typeof prisma) =>
    config.entityType === 'Customer' ? client.customer : client.supplier;

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(config.viewPermission),
    asyncHandler(async (req, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status : 'active';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const where: Prisma.CustomerWhereInput = {
        ...(status === 'active' ? { isArchived: false } : status === 'archived' ? { isArchived: true } : {}),
        ...(search
          ? {
              OR: [
                { code: { contains: search, mode: 'insensitive' } },
                { name: { contains: search, mode: 'insensitive' } },
                { contactPerson: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { gstin: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const delegate = getDelegate(prisma) as unknown as typeof prisma.customer;
      const [rows, total] = await Promise.all([
        delegate.findMany({
          where,
          skip,
          take: limit,
          orderBy: readSort<Prisma.CustomerOrderByWithRelationInput>(req, {
          code: (dir) => ({ code: dir }),
          name: (dir) => ({ name: dir }),
          openingBalance: (dir) => ({ openingBalance: dir }),
        }, [{ isArchived: 'asc' }, { name: 'asc' }]),
        }),
        delegate.count({ where }),
      ]);

      res.json({
        data: rows.map(serializeParty),
        meta: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    })
  );

  router.get(
    '/:id',
    requirePermission(config.viewPermission),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);
      const delegate = getDelegate(prisma) as unknown as typeof prisma.customer;
      const record = await delegate.findUnique({ where: { id } });
      if (!record) throw new NotFoundError(`${config.entityType} not found`);

      const serialized = serializeParty(record);
      const balances =
        config.entityType === 'Customer' ? await getCustomerBalances(id) : await getSupplierBalances(id);
      const summary = balances[0];

      res.json({
        data: {
          ...serialized,
          totalBilled: summary?.totalBilled ?? 0,
          totalCredited: summary?.totalCredited ?? 0,
          totalPaid: summary?.totalPaid ?? 0,
          outstandingBalance: summary?.outstandingBalance ?? serialized.openingBalance,
        },
      });
    })
  );

  router.get(
    '/:id/ledger',
    requirePermission(config.viewPermission),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);

      if (config.entityType === 'Customer') {
        const customer = await prisma.customer.findUnique({
          where: { id },
          include: {
            salesInvoices: {
              where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'] } },
              orderBy: { invoiceDate: 'asc' },
            },
            creditNotes: { orderBy: { issueDate: 'asc' } },
            receipts: {
              orderBy: { receiptDate: 'asc' },
              include: { paymentMethod: { select: { name: true } } },
            },
          },
        });
        if (!customer) throw new NotFoundError('Customer not found');

        const summary = (await getCustomerBalances(id))[0];
        const entries: Array<{
          date: string;
          type: string;
          reference: string;
          status: string;
          debit: number;
          credit: number;
          runningBalance: number;
        }> = [];

        for (const inv of customer.salesInvoices) {
          if (inv.status === 'CANCELLED') continue;
          entries.push({
            date: inv.invoiceDate.toISOString().slice(0, 10),
            type: 'INVOICE',
            reference: inv.invoiceNumber ?? inv.id,
            status: inv.status,
            debit: Number(inv.grandTotal),
            credit: 0,
            runningBalance: 0,
          });
        }
        for (const cn of customer.creditNotes) {
          entries.push({
            date: cn.issueDate.toISOString().slice(0, 10),
            type: 'CREDIT_NOTE',
            reference: cn.creditNoteNumber,
            status: 'ISSUED',
            debit: 0,
            credit: Number(cn.grandTotal),
            runningBalance: 0,
          });
        }
        for (const r of customer.receipts) {
          entries.push({
            date: r.receiptDate.toISOString().slice(0, 10),
            type: `RECEIPT (${r.paymentMethod.name})`,
            reference: r.receiptNumber,
            status: r.status,
            debit: 0,
            credit: r.status === 'POSTED' ? Number(r.amount) : 0,
            runningBalance: 0,
          });
        }

        entries.sort((a, b) => a.date.localeCompare(b.date));
        let running = round2(Number(customer.openingBalance));
        for (const entry of entries) {
          running = round2(running + entry.debit - entry.credit);
          entry.runningBalance = running;
        }

        res.json({
          data: {
            party: serializeParty(customer),
            summary,
            entries,
          },
        });
        return;
      }

      const supplier = await prisma.supplier.findUnique({
        where: { id },
        include: {
          goodsReceipts: {
            where: { status: 'CONFIRMED' },
            orderBy: { receiptDate: 'asc' },
          },
          payments: {
            orderBy: { paymentDate: 'asc' },
            include: { paymentMethod: { select: { name: true } } },
          },
        },
      });
      if (!supplier) throw new NotFoundError('Supplier not found');

      const summary = (await getSupplierBalances(id))[0];
      const entries: Array<{
        date: string;
        type: string;
        reference: string;
        status: string;
        debit: number;
        credit: number;
        runningBalance: number;
      }> = [];

      for (const gr of supplier.goodsReceipts) {
        entries.push({
          date: gr.receiptDate.toISOString().slice(0, 10),
          type: 'GOODS_RECEIPT',
          reference: gr.receiptNumber,
          status: gr.status,
          debit: Number(gr.grandTotal),
          credit: 0,
          runningBalance: 0,
        });
      }
      for (const p of supplier.payments) {
        entries.push({
          date: p.paymentDate.toISOString().slice(0, 10),
          type: `PAYMENT (${p.paymentMethod.name})`,
          reference: p.paymentNumber,
          status: p.status,
          debit: 0,
          credit: p.status === 'POSTED' ? Number(p.amount) : 0,
          runningBalance: 0,
        });
      }

      entries.sort((a, b) => a.date.localeCompare(b.date));
      let running = round2(Number(supplier.openingBalance));
      for (const entry of entries) {
        running = round2(running + entry.debit - entry.credit);
        entry.runningBalance = running;
      }

      res.json({
        data: {
          party: serializeParty(supplier),
          summary,
          entries,
        },
      });
    })
  );

  router.post(
    '/',
    requirePermission(config.managePermission),
    validateBody(createCustomerSchema),
    asyncHandler(async (req, res) => {
      const input = req.body as z.infer<typeof createCustomerSchema>;
      const delegate = getDelegate(prisma) as unknown as typeof prisma.customer;

      if (input.code) {
        const existingCode = await delegate.findUnique({ where: { code: input.code } });
        if (existingCode) {
          throw new ConflictError(`${config.entityType} code "${input.code}" already exists`);
        }
      }

      const created = await prisma.$transaction(async (tx) => {
        const txDelegate = getDelegate(tx) as unknown as typeof prisma.customer;
        const code = input.code && input.code.length > 0 ? input.code : await allocateNextNumber(tx, config.docType);

        const record = await txDelegate.create({
          data: {
            code,
            name: input.name,
            contactPerson: input.contactPerson ?? '',
            phone: input.phone ?? '',
            email: input.email ?? '',
            address: input.address ?? '',
            stateCode: input.stateCode ?? '',
            gstin: input.gstin ?? '',
            notes: input.notes ?? '',
            openingBalance: input.openingBalance ?? 0,
          },
        });

        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: `${config.entityType.toUpperCase()}_CREATED`,
            entityType: config.entityType,
            entityId: record.id,
            metadata: { code: record.code, name: record.name },
            ipAddress: req.ip,
          },
          tx
        );

        return record;
      });

      res.status(201).json({ data: serializeParty(created) });
    })
  );

  router.patch(
    '/:id',
    requirePermission(config.managePermission),
    validateBody(updateCustomerSchema),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);
      const input = req.body as z.infer<typeof updateCustomerSchema>;
      const delegate = getDelegate(prisma) as unknown as typeof prisma.customer;

      const existing = await delegate.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(`${config.entityType} not found`);

      if (input.code && input.code !== existing.code) {
        const dup = await delegate.findUnique({ where: { code: input.code } });
        if (dup) throw new ConflictError(`${config.entityType} code "${input.code}" already exists`);
      }

      const updated = await prisma.$transaction(async (tx) => {
        const txDelegate = getDelegate(tx) as unknown as typeof prisma.customer;
        const record = await txDelegate.update({
          where: { id },
          data: {
            ...(input.code && input.code.length > 0 ? { code: input.code } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.contactPerson !== undefined ? { contactPerson: input.contactPerson } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            ...(input.email !== undefined ? { email: input.email } : {}),
            ...(input.address !== undefined ? { address: input.address } : {}),
            ...(input.stateCode !== undefined ? { stateCode: input.stateCode } : {}),
            ...(input.gstin !== undefined ? { gstin: input.gstin } : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
            ...(input.openingBalance !== undefined ? { openingBalance: input.openingBalance } : {}),
          },
        });

        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: `${config.entityType.toUpperCase()}_UPDATED`,
            entityType: config.entityType,
            entityId: record.id,
            metadata: { code: record.code, name: record.name },
            ipAddress: req.ip,
          },
          tx
        );

        return record;
      });

      res.json({ data: serializeParty(updated) });
    })
  );

  router.post(
    '/:id/archive',
    requirePermission(config.managePermission),
    validateBody(archiveToggleSchema),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);
      const { isArchived } = req.body as { isArchived: boolean };
      const delegate = getDelegate(prisma) as unknown as typeof prisma.customer;

      const existing = await delegate.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(`${config.entityType} not found`);

      const updated = await prisma.$transaction(async (tx) => {
        const txDelegate = getDelegate(tx) as unknown as typeof prisma.customer;
        const record = await txDelegate.update({
          where: { id },
          data: { isArchived },
        });

        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: isArchived ? `${config.entityType.toUpperCase()}_ARCHIVED` : `${config.entityType.toUpperCase()}_RESTORED`,
            entityType: config.entityType,
            entityId: record.id,
            metadata: { code: record.code, name: record.name },
            ipAddress: req.ip,
          },
          tx
        );

        return record;
      });

      res.json({ data: serializeParty(updated) });
    })
  );

  return router;
}
