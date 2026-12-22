import { Prisma } from '@prisma/client';

type LockableTable =
  | 'SalesInvoice'
  | 'PurchaseOrder'
  | 'CustomerReceipt'
  | 'SupplierPayment'
  | 'GoodsReceipt'
  | 'Expense';

/**
 * Locks rows until the surrounding transaction ends, so a status or balance that is
 * read afterwards cannot be changed by a concurrent request. Ids are locked in
 * sorted order to avoid deadlocks.
 */
export async function lockRows(tx: Prisma.TransactionClient, table: LockableTable, ids: string[]): Promise<void> {
  for (const id of [...new Set(ids)].sort()) {
    await tx.$queryRaw`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE id = ${id} FOR UPDATE`;
  }
}
