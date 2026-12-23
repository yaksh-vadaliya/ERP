import type { Prisma } from '@prisma/client';

type LockableTable =
  | 'SalesInvoice'
  | 'PurchaseOrder'
  | 'CustomerReceipt'
  | 'SupplierPayment'
  | 'GoodsReceipt'
  | 'Expense';

type Lockable = {
  updateMany(args: { where: { id: string }; data: { lockVersion: { increment: number } } }): Promise<unknown>;
};

/**
 * Claims records for the surrounding transaction, so a status or balance that is read
 * afterwards cannot be changed by a concurrent request. MongoDB has no row locks, but two
 * transactions cannot both write the same record: the later one fails, and lib/prisma.ts
 * runs it again from the start with the new values. Ids that don't exist are ignored.
 */
export async function lockRows(tx: Prisma.TransactionClient, table: LockableTable, ids: string[]): Promise<void> {
  const delegate = tx[(table[0]!.toLowerCase() + table.slice(1)) as Uncapitalize<LockableTable>] as unknown as Lockable;
  for (const id of [...new Set(ids)].sort()) {
    await delegate.updateMany({ where: { id }, data: { lockVersion: { increment: 1 } } });
  }
}
