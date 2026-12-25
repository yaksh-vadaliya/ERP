import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';
import { currentBusinessId } from './tenant.js';

/** The profile and settings of the business the current request belongs to. */
export function getBusiness(client: Prisma.TransactionClient = prisma) {
  return client.businessSettings.findUniqueOrThrow({ where: { id: currentBusinessId() } });
}

/** A business that is not registered for GST must not charge it, whatever the request says. */
export function withoutGst<T extends { taxRatePercent: number }>(lines: T[], gstRegistered: boolean): T[] {
  return gstRegistered ? lines : lines.map((line) => ({ ...line, taxRatePercent: 0 }));
}
