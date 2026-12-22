import { DocumentType, Prisma } from '@prisma/client';

/**
 * Atomically allocates and increments the next formatted sequential number
 * inside an active Prisma transaction.
 */
export async function allocateNextNumber(
  tx: Prisma.TransactionClient,
  docType: DocumentType
): Promise<string> {
  const updated = await tx.numberSequence.update({
    where: { docType },
    data: { nextNumber: { increment: 1 } },
  });

  const allocated = updated.nextNumber - 1;
  return `${updated.prefix}${String(allocated).padStart(updated.padding, '0')}`;
}
