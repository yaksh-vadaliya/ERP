import { Router } from 'express';
import { Prisma, StockMovementType } from '@prisma/client';
import { z } from 'zod';
import { PERMISSIONS, stockAdjustmentSchema } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { executeIdempotent } from '../../lib/idempotency.js';
import { prisma } from '../../lib/prisma.js';
import { applyStockMovement, getStockStatus } from '../../lib/stock.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const inventoryRouter = Router();

inventoryRouter.use(requireAuth);

inventoryRouter.get(
  '/alerts',
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  asyncHandler(async (_req, res) => {
    const lowProducts = await prisma.product.findMany({
      where: {
        isArchived: false,
        isActive: true,
        currentStock: { lte: prisma.product.fields.reorderLevel },
      },
      orderBy: [{ currentStock: 'asc' }, { name: 'asc' }],
      include: {
        category: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true, symbol: true } },
        taxRate: { select: { id: true, name: true, ratePercent: true } },
      },
    });

    res.json({
      data: lowProducts.map((p) => {
        const currentStock = Number(p.currentStock);
        const reorderLevel = Number(p.reorderLevel);
        return {
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          unit: p.unit,
          taxRatePercent: Number(p.taxRate.ratePercent),
          purchaseCost: Number(p.purchaseCost),
          currentStock,
          reorderLevel,
          shortfall: Math.max(0, reorderLevel - currentStock),
          stockStatus: getStockStatus(currentStock, reorderLevel),
        };
      }),
    });
  })
);

inventoryRouter.get(
  '/movements',
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  asyncHandler(async (req, res) => {
    const productId = typeof req.query.productId === 'string' && req.query.productId ? req.query.productId : undefined;
    const movementType =
      typeof req.query.movementType === 'string' && req.query.movementType
        ? (req.query.movementType as StockMovementType)
        : undefined;
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(`${req.query.to}T23:59:59.999Z`) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const where: Prisma.StockMovementWhereInput = {
      ...(productId ? { productId } : {}),
      ...(movementType ? { movementType } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              unit: { select: { symbol: true } },
            },
          },
          actor: { select: { id: true, fullName: true, email: true } },
        },
      }),
      prisma.stockMovement.count({ where }),
    ]);

    res.json({
      data: rows.map((m) => ({
        ...m,
        quantityDelta: Number(m.quantityDelta),
        balanceAfter: Number(m.balanceAfter),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

inventoryRouter.post(
  '/adjustments',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validateBody(stockAdjustmentSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof stockAdjustmentSchema>;

    await executeIdempotent(req, res, 201, async (tx) => {
      const result = await applyStockMovement(tx, {
        productId: input.productId,
        movementType: input.movementType,
        quantityDelta: input.quantityDelta,
        referenceType: 'ManualAdjustment',
        referenceId: req.auth!.userId,
        reason: input.reason,
        actorUserId: req.auth!.userId,
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'INVENTORY_ADJUSTED',
          entityType: 'Product',
          entityId: input.productId,
          metadata: {
            sku: result.sku,
            movementType: input.movementType,
            quantityDelta: input.quantityDelta,
            previousStock: result.previousStock,
            balanceAfter: result.currentStock,
            reason: input.reason,
          },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...result,
        movement: {
          ...result.movement,
          quantityDelta: Number(result.movement.quantityDelta),
          balanceAfter: Number(result.movement.balanceAfter),
        },
      };
    });
  })
);
