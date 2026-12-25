import type { Prisma, PrismaClient } from '@prisma/client';
import { currentBusinessId } from './tenant.js';

type LockableTable =
  | 'SalesInvoice'
  | 'PurchaseOrder'
  | 'CustomerReceipt'
  | 'SupplierPayment'
  | 'GoodsReceipt'
  | 'Expense';

/**
 * Claims records for the surrounding transaction, so a status or balance that is read
 * afterwards cannot be changed by a concurrent request. MongoDB has no row locks, but two
 * transactions cannot both write the same record: the later one fails, and lib/prisma.ts
 * runs it again from the start with the new values. Ids that don't exist,
 * or belong to another business, are ignored.
 */
export async function lockRows(tx: Prisma.TransactionClient, table: LockableTable, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  // A direct command, because it claims every record in one trip to the database.
  await (tx as PrismaClient).$runCommandRaw({
    update: table,
    updates: [{ q: { _id: { $in: [...new Set(ids)] }, businessId: currentBusinessId() }, u: { $inc: { lockVersion: 1 } }, multi: true }],
  });
}
