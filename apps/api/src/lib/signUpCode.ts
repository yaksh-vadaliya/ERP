import { randomUUID, timingSafeEqual } from 'node:crypto';
import { sendAccountExists, sendSignUpCode } from './mail.js';
import { prisma } from './prisma.js';
import { CODE_MINUTES, CODE_TRIES, CODES_PER_HOUR, hashCode, newCode } from './resetCode.js';

/**
 * Codes that prove someone signing up owns the email address. Without this, anyone could
 * open an account in somebody else's name and wait for them to use it.
 */
export async function issueSignUpCode(email: string): Promise<void> {
  const recent = await prisma.signUpCode.count({ where: { email, createdAt: { gt: new Date(Date.now() - 60 * 60_000) } } });
  if (recent >= CODES_PER_HOUR) return;

  const id = randomUUID();
  const code = newCode();
  await prisma.signUpCode.create({
    data: { id, email, codeHash: hashCode(id, code), usedAt: null, expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) },
  });
  // The page gives the same answer either way. Only the owner of the inbox learns the difference.
  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  await (taken ? sendAccountExists(email) : sendSignUpCode(email, code, CODE_MINUTES));
}

/** Uses up one try of the newest code. Returns its id when the code is right. */
export async function checkSignUpCode(email: string, code: string): Promise<string | null> {
  const latest = await prisma.signUpCode.findFirst({ where: { email }, orderBy: { createdAt: 'desc' } });
  if (!latest || latest.usedAt || latest.expiresAt <= new Date()) return null;
  // Counted before comparing, so parallel guesses cannot get extra tries.
  const counted = await prisma.signUpCode.updateMany({ where: { id: latest.id, attempts: { lt: CODE_TRIES } }, data: { attempts: { increment: 1 } } });
  if (counted.count === 0) return null;
  return timingSafeEqual(Buffer.from(latest.codeHash), Buffer.from(hashCode(latest.id, code))) ? latest.id : null;
}
