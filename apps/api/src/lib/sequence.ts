import { DocumentType, type Prisma, type PrismaClient } from '@prisma/client';
import { currentBusinessId } from './tenant.js';

/**
 * Atomically allocates and increments the next formatted sequential number
 * inside an active Prisma transaction.
 */
export async function allocateNextNumber(
  tx: Prisma.TransactionClient,
  docType: DocumentType
): Promise<string> {
  for (;;) {
    // One trip instead of three. Like any write here, it is undone if the transaction fails.
    const { value } = (await (tx as PrismaClient).$runCommandRaw({
      findAndModify: 'NumberSequence',
      query: { docType, businessId: currentBusinessId() }, // raw commands are not limited by lib/prisma.ts
      update: { $inc: { nextNumber: 1 } },
    })) as { value: { prefix: string; nextNumber: number; padding: number } | null };
    if (!value) throw new Error(`No number sequence for ${docType}`);
    const allocated = `${value.prefix}${String(value.nextNumber).padStart(value.padding, '0')}`;
    // People can type customer and supplier codes themselves, so skip any that are taken.
    if (!TYPED_BY_HAND.has(docType) || !(await usedNumbers(tx, docType, allocated)).includes(allocated)) return allocated;
  }
}

const TYPED_BY_HAND = new Set<DocumentType>([DocumentType.CUSTOMER, DocumentType.SUPPLIER]);

/** The numbers of this kind that start with the given text. */
async function usedNumbers(db: Prisma.TransactionClient, docType: DocumentType, startsWith: string): Promise<string[]> {
  const text = { startsWith };
  switch (docType) {
    case DocumentType.INVOICE:
      return (await db.salesInvoice.findMany({ where: { invoiceNumber: text }, select: { invoiceNumber: true } })).map((r) => r.invoiceNumber!);
    case DocumentType.PURCHASE_ORDER:
      return (await db.purchaseOrder.findMany({ where: { poNumber: text }, select: { poNumber: true } })).map((r) => r.poNumber);
    case DocumentType.GOODS_RECEIPT:
      return (await db.goodsReceipt.findMany({ where: { receiptNumber: text }, select: { receiptNumber: true } })).map((r) => r.receiptNumber);
    case DocumentType.CREDIT_NOTE:
      return (await db.creditNote.findMany({ where: { creditNoteNumber: text }, select: { creditNoteNumber: true } })).map((r) => r.creditNoteNumber);
    case DocumentType.RECEIPT:
      return (await db.customerReceipt.findMany({ where: { receiptNumber: text }, select: { receiptNumber: true } })).map((r) => r.receiptNumber);
    case DocumentType.PAYMENT:
      return (await db.supplierPayment.findMany({ where: { paymentNumber: text }, select: { paymentNumber: true } })).map((r) => r.paymentNumber);
    case DocumentType.EXPENSE:
      return (await db.expense.findMany({ where: { expenseNumber: text }, select: { expenseNumber: true } })).map((r) => r.expenseNumber);
    case DocumentType.CUSTOMER:
      return (await db.customer.findMany({ where: { code: text }, select: { code: true } })).map((r) => r.code);
    case DocumentType.SUPPLIER:
      return (await db.supplier.findMany({ where: { code: text }, select: { code: true } })).map((r) => r.code);
  }
}

/** The lowest next number that cannot repeat one already used with this prefix. */
export async function lowestFreeNumber(db: Prisma.TransactionClient, docType: DocumentType, prefix: string): Promise<number> {
  const used = (await usedNumbers(db, docType, prefix))
    .map((number) => number.slice(prefix.length))
    .filter((rest) => /^\d+$/.test(rest))
    .map(Number);
  return used.reduce((max, n) => Math.max(max, n), 0) + 1;
}
