import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ConflictError } from './errors.js';
import { prisma } from './prisma.js';

/**
 * Executes a mutating transaction protected by the optional `Idempotency-Key` header.
 * A repeat of the same key by the same user on the same action returns the stored response.
 */
export async function executeIdempotent<T>(
  req: Request,
  res: Response,
  statusCode: number,
  work: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<void> {
  const rawKey = req.get('idempotency-key')?.trim();
  const endpoint = `${req.method}:${req.baseUrl}${req.path}`;
  const userId = req.auth?.userId ?? null;

  const replay = async (): Promise<boolean> => {
    if (!rawKey) return false;
    const existing = await prisma.idempotencyRecord.findUnique({ where: { key: rawKey } });
    if (!existing) return false;
    if (existing.endpoint !== endpoint || existing.userId !== userId) {
      throw new ConflictError('This Idempotency-Key was already used for a different request');
    }
    res.status(existing.responseStatus).json(existing.responseBody);
    return true;
  };

  if (await replay()) return;

  let data: T;
  try {
    data = await prisma.$transaction(async (tx) => {
      const result = await work(tx);
      if (rawKey) {
        await tx.idempotencyRecord.createMany({
          data: {
            key: rawKey,
            endpoint,
            userId,
            responseStatus: statusCode,
            responseBody: { data: result } as unknown as Prisma.InputJsonValue,
          },
        });
      }
      return result;
    });
  } catch (err) {
    // A simultaneous request with the same key may have committed first.
    if (await replay()) return;
    throw err;
  }

  res.status(statusCode).json({ data });
}
