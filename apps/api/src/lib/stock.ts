import { randomUUID } from 'node:crypto';
import { Prisma, StockMovementType } from '@prisma/client';
import { AppError, NotFoundError } from './errors.js';
import { round3 } from './money.js';

export interface ApplyStockInput {
  productId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  actorUserId: string;
}

export function getStockStatus(currentStock: number, reorderLevel: number): 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' {
  if (currentStock <= 0) return 'OUT_OF_STOCK';
  if (currentStock <= reorderLevel) return 'LOW_STOCK';
  return 'IN_STOCK';
}

/**
 * Validates non-negative stock, updates Product.currentStock, and records an immutable
 * StockMovement entry. If another transaction changes the product first, the update below
 * conflicts and the whole transaction runs again (see lib/prisma.ts).
 */
export async function applyStockMovement(tx: Prisma.TransactionClient, input: ApplyStockInput) {
  const product = await tx.product.findUnique({
    where: { id: input.productId },
    select: { id: true, sku: true, name: true, currentStock: true, reorderLevel: true },
  });
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const currentStock = Number(product.currentStock);
  const reorderLevel = Number(product.reorderLevel);
  const delta = round3(input.quantityDelta);
  const nextStock = round3(currentStock + delta);

  if (nextStock < 0) {
    throw new AppError(
      400,
      'INSUFFICIENT_STOCK',
      `Insufficient stock for ${product.sku} (${product.name}): available ${currentStock}, requested deduction ${Math.abs(delta)}`
    );
  }

  await tx.product.updateMany({ where: { id: product.id }, data: { currentStock: nextStock } });

  const movement = {
    id: randomUUID(),
    createdAt: new Date(),
    productId: product.id,
    movementType: input.movementType,
    quantityDelta: delta,
    balanceAfter: nextStock,
    referenceType: input.referenceType ?? '',
    referenceId: input.referenceId ?? '',
    reason: input.reason ?? '',
    actorUserId: input.actorUserId,
  };
  await tx.stockMovement.createMany({ data: movement });

  return {
    productId: product.id,
    sku: product.sku,
    name: product.name,
    previousStock: currentStock,
    currentStock: nextStock,
    reorderLevel,
    stockStatus: getStockStatus(nextStock, reorderLevel),
    movement,
  };
}
