import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

export interface AuditInput {
  /** Only needed while signing in, before a business is selected. */
  businessId?: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordAuditEvent(
  input: AuditInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma
): Promise<void> {
  // createMany is one trip to the database; create would read the record back as well.
  await tx.auditEvent.createMany({
    data: {
      businessId: input.businessId ?? null, // inside a business, lib/prisma.ts fills this in
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: (input.metadata ?? null) as Prisma.InputJsonValue | null,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
