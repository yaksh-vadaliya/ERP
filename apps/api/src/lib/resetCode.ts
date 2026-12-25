import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { recordAuditEvent } from './audit.js';
import { sendResetCode } from './mail.js';
import { prisma } from './prisma.js';

/**
 * Password reset codes, and what they share with sign-up codes. Six digits are easy to type but also easy to guess, so each code
 * works for ten minutes and five tries, and an account gets at most five codes an hour, no
 * matter how many addresses the requests come from.
 */
export const CODE_MINUTES = 10;
export const CODE_TRIES = 5;
export const CODES_PER_HOUR = 5;

/** Keyed with the server's secret, so a leaked database does not reveal the codes. */
export const hashCode = (id: string, code: string) => createHmac('sha256', env.SESSION_SECRET).update(`${id}:${code}`).digest('hex');

export const newCode = () => String(randomInt(1_000_000)).padStart(6, '0');

export async function issueResetCode(user: { id: string; email: string; businessId: string | null }, ipAddress?: string): Promise<void> {
  const recent = await prisma.passwordResetToken.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60 * 60_000) } },
  });
  if (recent >= CODES_PER_HOUR) return;

  const id = randomUUID();
  const code = newCode();
  await prisma.passwordResetToken.create({
    data: { id, userId: user.id, tokenHash: hashCode(id, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) },
  });
  await sendResetCode(user.email, code, CODE_MINUTES);
  await recordAuditEvent({ businessId: user.businessId, actorUserId: user.id, action: 'AUTH_PASSWORD_RESET_REQUESTED', entityType: 'User', entityId: user.id, ipAddress });
}

/** Uses up one try of the newest code. Returns its id when the code is right. */
export async function checkResetCode(userId: string, code: string): Promise<string | null> {
  const latest = await prisma.passwordResetToken.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } });
  if (!latest || latest.usedAt || latest.expiresAt <= new Date()) return null;
  // Counted before comparing, so parallel guesses cannot get extra tries.
  const counted = await prisma.passwordResetToken.updateMany({
    where: { id: latest.id, attempts: { lt: CODE_TRIES } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) return null;
  return timingSafeEqual(Buffer.from(latest.tokenHash), Buffer.from(hashCode(latest.id, code))) ? latest.id : null;
}
