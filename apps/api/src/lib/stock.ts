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
 * Locks the target product row inside an active transaction, validates non-negative stock,
 * updates Product.currentStock, and records an immutable StockMovement entry.
 */
export async function applyStockMovement(tx: Prisma.TransactionClient, input: ApplyStockInput) {
  const lockedRows = await tx.$queryRaw<
    Array<{
      id: string;
      sku: string;
      name: string;
      currentStock: Prisma.Decimal;
      reorderLevel: Prisma.Decimal;
      isArchived: boolean;
    }>
  >`SELECT id, sku, name, "currentStock", "reorderLevel", "isArchived" FROM "Product" WHERE id = ${input.productId} FOR UPDATE`;

  const product = lockedRows[0];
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

  await tx.product.update({
    where: { id: product.id },
    data: { currentStock: nextStock },
  });

  const movement = await tx.stockMovement.create({
    data: {
      productId: product.id,
      movementType: input.movementType,
      quantityDelta: delta,
      balanceAfter: nextStock,
      referenceType: input.referenceType ?? '',
      referenceId: input.referenceId ?? '',
      reason: input.reason ?? '',
      actorUserId: input.actorUserId,
    },
  });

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
