import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  archiveToggleSchema,
  createProductSchema,
  PERMISSIONS,
  updateProductSchema,
} from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { readSort } from '../../lib/sort.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const productsRouter = Router();

const uuidParam = z.string().uuid('Invalid product id');

function computeStockStatus(currentStock: number, reorderLevel: number): 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' {
  if (currentStock <= 0) return 'OUT_OF_STOCK';
  if (currentStock <= reorderLevel) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function serializeProduct(p: {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  unitId: string;
  taxRateId: string;
  hsnCode: string;
  purchaseCost: number;
  sellingPrice: number;
  currentStock: number;
  reorderLevel: number;
  isActive: boolean;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
  category?: { id: string; name: string };
  unit?: { id: string; name: string; symbol: string };
  taxRate?: { id: string; name: string; ratePercent: number };
}) {
  const currentStock = Number(p.currentStock);
  const reorderLevel = Number(p.reorderLevel);
  return {
    ...p,
    purchaseCost: Number(p.purchaseCost),
    sellingPrice: Number(p.sellingPrice),
    currentStock,
    reorderLevel,
    stockStatus: computeStockStatus(currentStock, reorderLevel),
    ...(p.taxRate
      ? {
          taxRate: {
            ...p.taxRate,
            ratePercent: Number(p.taxRate.ratePercent),
          },
        }
      : {}),
  };
}

productsRouter.use(requireAuth);

productsRouter.get(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const archived = typeof req.query.archived === 'string' ? req.query.archived : 'active';
    const active = typeof req.query.active === 'string' ? req.query.active : 'all';
    const categoryId = typeof req.query.categoryId === 'string' && req.query.categoryId ? req.query.categoryId : undefined;
    const stockStatus = typeof req.query.stockStatus === 'string' ? req.query.stockStatus : 'ALL';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      ...(archived === 'active' ? { isArchived: false } : archived === 'archived' ? { isArchived: true } : {}),
      ...(active === 'true' ? { isActive: true } : active === 'false' ? { isActive: false } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(stockStatus === 'OUT_OF_STOCK'
        ? { currentStock: { lte: 0 } }
        : stockStatus === 'LOW_STOCK'
          ? { currentStock: { gt: 0, lte: prisma.product.fields.reorderLevel } }
          : stockStatus === 'IN_STOCK'
            ? { currentStock: { gt: prisma.product.fields.reorderLevel } }
            : {}),
      ...(search
        ? {
            OR: [
              { sku: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { hsnCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: readSort<Prisma.ProductOrderByWithRelationInput>(req, {
          sku: (dir) => ({ sku: dir }),
          name: (dir) => ({ name: dir }),
          category: (dir) => ({ category: { name: dir } }),
          purchaseCost: (dir) => ({ purchaseCost: dir }),
          sellingPrice: (dir) => ({ sellingPrice: dir }),
          currentStock: (dir) => ({ currentStock: dir }),
        }, [{ isArchived: 'asc' }, { name: 'asc' }]),
        include: {
          category: { select: { id: true, name: true } },
          unit: { select: { id: true, name: true, symbol: true } },
          taxRate: { select: { id: true, name: true, ratePercent: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      data: rows.map(serializeProduct),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

productsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true, symbol: true } },
        taxRate: { select: { id: true, name: true, ratePercent: true } },
      },
    });

    if (!product) throw new NotFoundError('Product not found');
    res.json({ data: serializeProduct(product) });
  })
);

productsRouter.post(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateBody(createProductSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createProductSchema>;

    const [existingSku, category, unit, taxRate, settings] = await Promise.all([
      prisma.product.findUnique({ where: { sku: input.sku } }),
      prisma.category.findUnique({ where: { id: input.categoryId } }),
      prisma.unitOfMeasure.findUnique({ where: { id: input.unitId } }),
      prisma.taxRate.findUnique({ where: { id: input.taxRateId } }),
      prisma.businessSettings.findUnique({ where: { id: 'default' } }),
    ]);

    if (existingSku) throw new ConflictError(`SKU "${input.sku}" already exists`);
    if (!category || category.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected category is invalid or archived');
    if (!unit || unit.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected unit is invalid or archived');
    if (!taxRate || taxRate.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected tax rate is invalid or archived');

    const reorderLevel = input.reorderLevel ?? Number(settings?.defaultReorderLevel ?? 5);

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: input.sku,
          name: input.name,
          categoryId: input.categoryId,
          unitId: input.unitId,
          taxRateId: input.taxRateId,
          hsnCode: input.hsnCode ?? '',
          purchaseCost: input.purchaseCost,
          sellingPrice: input.sellingPrice,
          reorderLevel,
          isActive: input.isActive ?? true,
        },
        include: {
          category: { select: { id: true, name: true } },
          unit: { select: { id: true, name: true, symbol: true } },
          taxRate: { select: { id: true, name: true, ratePercent: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PRODUCT_CREATED',
          entityType: 'Product',
          entityId: product.id,
          metadata: { sku: product.sku, name: product.name, reorderLevel },
          ipAddress: req.ip,
        },
        tx
      );

      return product;
    });

    res.status(201).json({ data: serializeProduct(created) });
  })
);

productsRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateBody(updateProductSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const input = req.body as z.infer<typeof updateProductSchema>;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Product not found');

    if (input.sku && input.sku !== existing.sku) {
      const dup = await prisma.product.findUnique({ where: { sku: input.sku } });
      if (dup) throw new ConflictError(`SKU "${input.sku}" already exists`);
    }

    if (input.categoryId && input.categoryId !== existing.categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!cat || cat.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected category is invalid or archived');
    }
    if (input.unitId && input.unitId !== existing.unitId) {
      const unit = await prisma.unitOfMeasure.findUnique({ where: { id: input.unitId } });
      if (!unit || unit.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected unit is invalid or archived');
    }
    if (input.taxRateId && input.taxRateId !== existing.taxRateId) {
      const tax = await prisma.taxRate.findUnique({ where: { id: input.taxRateId } });
      if (!tax || tax.isArchived) throw new AppError(400, 'INVALID_MASTER', 'Selected tax rate is invalid or archived');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.unitId !== undefined ? { unitId: input.unitId } : {}),
          ...(input.taxRateId !== undefined ? { taxRateId: input.taxRateId } : {}),
          ...(input.hsnCode !== undefined ? { hsnCode: input.hsnCode } : {}),
          ...(input.purchaseCost !== undefined ? { purchaseCost: input.purchaseCost } : {}),
          ...(input.sellingPrice !== undefined ? { sellingPrice: input.sellingPrice } : {}),
          ...(input.reorderLevel !== undefined ? { reorderLevel: input.reorderLevel } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          category: { select: { id: true, name: true } },
          unit: { select: { id: true, name: true, symbol: true } },
          taxRate: { select: { id: true, name: true, ratePercent: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'PRODUCT_UPDATED',
          entityType: 'Product',
          entityId: product.id,
          metadata: { sku: product.sku, name: product.name, isActive: product.isActive },
          ipAddress: req.ip,
        },
        tx
      );

      return product;
    });

    res.json({ data: serializeProduct(updated) });
  })
);

productsRouter.post(
  '/:id/archive',
  requirePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateBody(archiveToggleSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const { isArchived } = req.body as { isArchived: boolean };

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Product not found');

    const updated = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: { isArchived },
        include: {
          category: { select: { id: true, name: true } },
          unit: { select: { id: true, name: true, symbol: true } },
          taxRate: { select: { id: true, name: true, ratePercent: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: isArchived ? 'PRODUCT_ARCHIVED' : 'PRODUCT_RESTORED',
          entityType: 'Product',
          entityId: product.id,
          metadata: { sku: product.sku, name: product.name },
          ipAddress: req.ip,
        },
        tx
      );

      return product;
    });

    res.json({ data: serializeProduct(updated) });
  })
);
