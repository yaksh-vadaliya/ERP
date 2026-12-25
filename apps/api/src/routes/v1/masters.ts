import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  archiveToggleSchema,
  PERMISSIONS,
  simpleMasterNameSchema,
  taxRateSchema,
  unitOfMeasureSchema,
  updateTaxRateSchema,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const mastersRouter = Router();

mastersRouter.use(requireAuth);

const uuidParam = z.string().uuid('Invalid identifier');

type SimpleMasterModel = 'category' | 'paymentMethod' | 'expenseCategory';

interface SimpleMasterRow {
  id: string;
  name: string;
  isArchived: boolean;
  isSystem?: boolean;
}

interface SimpleMasterDelegate {
  findMany: (args: { where?: { isArchived?: boolean }; orderBy: { name: 'asc' } }) => Promise<SimpleMasterRow[]>;
  findUnique: (args: { where: { id: string } }) => Promise<SimpleMasterRow | null>;
  findFirst: (args: { where: { name: string } }) => Promise<SimpleMasterRow | null>;
  create: (args: { data: { name: string } }) => Promise<SimpleMasterRow>;
  update: (args: { where: { id: string }; data: { name?: string; isArchived?: boolean } }) => Promise<SimpleMasterRow>;
}

function registerSimpleMasterRoutes(path: string, entityType: string, modelKey: SimpleMasterModel) {
  const getDelegate = (client: Prisma.TransactionClient | typeof prisma) =>
    client[modelKey] as unknown as SimpleMasterDelegate;

  mastersRouter.get(
    path,
    asyncHandler(async (req, res) => {
      const includeArchived = req.query.includeArchived === 'true';
      const rows = await getDelegate(prisma).findMany({
        where: includeArchived ? undefined : { isArchived: false },
        orderBy: { name: 'asc' },
      });
      res.json({ data: rows });
    })
  );

  mastersRouter.post(
    path,
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateBody(simpleMasterNameSchema),
    asyncHandler(async (req, res) => {
      const { name } = req.body as { name: string };
      const dup = await getDelegate(prisma).findFirst({ where: { name } });
      if (dup) throw new ConflictError(`${entityType} "${name}" already exists`);

      const created = await prisma.$transaction(async (tx) => {
        const record = await getDelegate(tx).create({ data: { name } });
        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: `${entityType.toUpperCase()}_CREATED`,
            entityType,
            entityId: record.id,
            metadata: { name: record.name },
            ipAddress: req.ip,
          },
          tx
        );
        return record;
      });

      res.status(201).json({ data: created });
    })
  );

  mastersRouter.patch(
    `${path}/:id`,
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateBody(simpleMasterNameSchema),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);
      const { name } = req.body as { name: string };

      const existing = await getDelegate(prisma).findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(`${entityType} not found`);

      const updated = await prisma.$transaction(async (tx) => {
        const record = await getDelegate(tx).update({ where: { id }, data: { name } });
        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: `${entityType.toUpperCase()}_UPDATED`,
            entityType,
            entityId: record.id,
            metadata: { name: record.name },
            ipAddress: req.ip,
          },
          tx
        );
        return record;
      });

      res.json({ data: updated });
    })
  );

  mastersRouter.post(
    `${path}/:id/archive`,
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateBody(archiveToggleSchema),
    asyncHandler(async (req, res) => {
      const id = uuidParam.parse(req.params.id);
      const { isArchived } = req.body as { isArchived: boolean };

      const existing = await getDelegate(prisma).findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(`${entityType} not found`);
      if (existing.isSystem && isArchived) {
        throw new AppError(400, 'SYSTEM_RECORD_PROTECTED', 'System payment methods cannot be archived');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const record = await getDelegate(tx).update({ where: { id }, data: { isArchived } });
        await recordAuditEvent(
          {
            actorUserId: req.auth!.userId,
            action: isArchived ? `${entityType.toUpperCase()}_ARCHIVED` : `${entityType.toUpperCase()}_RESTORED`,
            entityType,
            entityId: record.id,
            metadata: { name: record.name },
            ipAddress: req.ip,
          },
          tx
        );
        return record;
      });

      res.json({ data: updated });
    })
  );
}

registerSimpleMasterRoutes('/categories', 'Category', 'category');
registerSimpleMasterRoutes('/payment-methods', 'PaymentMethod', 'paymentMethod');
registerSimpleMasterRoutes('/expense-categories', 'ExpenseCategory', 'expenseCategory');

// Tax Rates
mastersRouter.get(
  '/tax-rates',
  asyncHandler(async (req, res) => {
    const includeArchived = req.query.includeArchived === 'true';
    const rows = await prisma.taxRate.findMany({
      where: includeArchived ? undefined : { isArchived: false },
      orderBy: [{ ratePercent: 'asc' }, { name: 'asc' }],
    });
    res.json({
      data: rows.map((r) => ({ ...r, ratePercent: Number(r.ratePercent) })),
    });
  })
);

mastersRouter.post(
  '/tax-rates',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(taxRateSchema),
  asyncHandler(async (req, res) => {
    const { name, ratePercent, isDefault } = req.body as z.infer<typeof taxRateSchema>;
    const dup = await prisma.taxRate.findFirst({ where: { name } });
    if (dup) throw new ConflictError(`Tax rate "${name}" already exists`);

    const created = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.taxRate.updateMany({ data: { isDefault: false } });
      }
      const record = await tx.taxRate.create({
        data: { name, ratePercent, isDefault },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'TAXRATE_CREATED',
          entityType: 'TaxRate',
          entityId: record.id,
          metadata: { name: record.name, ratePercent },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.status(201).json({ data: { ...created, ratePercent: Number(created.ratePercent) } });
  })
);

mastersRouter.patch(
  '/tax-rates/:id',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(updateTaxRateSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const body = req.body as Partial<z.infer<typeof taxRateSchema>>;
    const existing = await prisma.taxRate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Tax rate not found');

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isDefault) {
        await tx.taxRate.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
      }
      const record = await tx.taxRate.update({ where: { id }, data: body });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'TAXRATE_UPDATED',
          entityType: 'TaxRate',
          entityId: record.id,
          metadata: { name: record.name, ratePercent: Number(record.ratePercent), isDefault: record.isDefault },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.json({ data: { ...updated, ratePercent: Number(updated.ratePercent) } });
  })
);

mastersRouter.post(
  '/tax-rates/:id/archive',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(archiveToggleSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { isArchived } = req.body as { isArchived: boolean };
    const existing = await prisma.taxRate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Tax rate not found');

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.taxRate.update({
        where: { id },
        data: { isArchived, isDefault: isArchived ? false : existing.isDefault },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: isArchived ? 'TAXRATE_ARCHIVED' : 'TAXRATE_RESTORED',
          entityType: 'TaxRate',
          entityId: record.id,
          metadata: { name: record.name },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.json({ data: { ...updated, ratePercent: Number(updated.ratePercent) } });
  })
);

// Units of Measure
mastersRouter.get(
  '/units',
  asyncHandler(async (req, res) => {
    const includeArchived = req.query.includeArchived === 'true';
    const rows = await prisma.unitOfMeasure.findMany({
      where: includeArchived ? undefined : { isArchived: false },
      orderBy: { name: 'asc' },
    });
    res.json({ data: rows });
  })
);

mastersRouter.post(
  '/units',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(unitOfMeasureSchema),
  asyncHandler(async (req, res) => {
    const { name, symbol } = req.body as z.infer<typeof unitOfMeasureSchema>;
    const dup = await prisma.unitOfMeasure.findFirst({ where: { symbol } });
    if (dup) throw new ConflictError(`Unit symbol "${symbol}" already exists`);

    const created = await prisma.$transaction(async (tx) => {
      const record = await tx.unitOfMeasure.create({ data: { name, symbol } });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'UNIT_CREATED',
          entityType: 'UnitOfMeasure',
          entityId: record.id,
          metadata: { name, symbol },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.status(201).json({ data: created });
  })
);

mastersRouter.patch(
  '/units/:id',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(unitOfMeasureSchema.partial()),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const body = req.body as Partial<z.infer<typeof unitOfMeasureSchema>>;
    const existing = await prisma.unitOfMeasure.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Unit not found');

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.unitOfMeasure.update({ where: { id }, data: body });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'UNIT_UPDATED',
          entityType: 'UnitOfMeasure',
          entityId: record.id,
          metadata: { name: record.name, symbol: record.symbol },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.json({ data: updated });
  })
);

mastersRouter.post(
  '/units/:id/archive',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(archiveToggleSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { isArchived } = req.body as { isArchived: boolean };
    const existing = await prisma.unitOfMeasure.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Unit not found');

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.unitOfMeasure.update({ where: { id }, data: { isArchived } });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: isArchived ? 'UNIT_ARCHIVED' : 'UNIT_RESTORED',
          entityType: 'UnitOfMeasure',
          entityId: record.id,
          metadata: { name: record.name, symbol: record.symbol },
          ipAddress: req.ip,
        },
        tx
      );
      return record;
    });

    res.json({ data: updated });
  })
);
