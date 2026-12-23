import { Router, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import {
  firebaseSignInSchema,
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  type AuthenticatedUser,
  type PermissionKey,
} from '@erp/shared';
import { env, SESSION_COOKIE_NAME } from '../../config/env.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { inBackground } from '../../lib/background.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, UnauthorizedError } from '../../lib/errors.js';
import { mailEnabled } from '../../lib/mail.js';
import { checkResetCode, issueResetCode } from '../../lib/resetCode.js';
import { firebaseWebConfig, verifyGoogleSignIn } from '../../lib/firebase.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { generateOpaqueToken, hashOpaqueToken } from '../../lib/tokens.js';
import { requireAuth } from '../../middleware/auth.js';
import { limitFailures, limitPasswordReset, limitSignIn } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';

export const authRouter = Router();

function buildCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE,
    path: '/',
    expires: expiresAt,
  };
}

const SAMPLE_PASSWORDS = new Set(['Admin@12345', 'Staff@12345']);

const withPermissions = {
  role: { include: { permissions: { include: { permission: true } } } },
} satisfies Prisma.UserInclude;

type UserWithPermissions = Prisma.UserGetPayload<{ include: typeof withPermissions }>;

/** Creates the session and its cookie. Call it only once the person's identity is proven. */
async function startSession(
  req: Request,
  res: Response,
  user: UserWithPermissions,
  method: 'password' | 'google'
): Promise<AuthenticatedUser> {
  if (!user.isActive) {
    throw new UnauthorizedError('Your account has been deactivated. Contact an administrator.');
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  // Side by side, not in a transaction: each step would otherwise be another
  // round trip to the database.
  await Promise.all([
    prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        userAgent: req.get('user-agent') ?? null,
        ipAddress: req.ip ?? null,
      },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      select: { id: true },
    }),
    recordAuditEvent({
      actorUserId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      metadata: { role: user.role.name, method },
      ipAddress: req.ip,
    }),
  ]);

  res.cookie(SESSION_COOKIE_NAME, rawToken, buildCookieOptions(expiresAt));

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    roleId: user.roleId,
    roleName: user.role.name,
    permissions: user.role.permissions.map((rp) => rp.permission.key as PermissionKey),
    sessionExpiresAt: expiresAt.toISOString(),
  };
}

authRouter.post(
  '/login',
  limitSignIn,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };

    const user = await prisma.user.findUnique({
      where: { email },
      include: withPermissions,
    });

    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      await recordAuditEvent({
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        entityId: user?.id ?? email,
        metadata: { email },
        ipAddress: req.ip,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    // These passwords are printed in the project, so they must never open a live site.
    if (env.NODE_ENV === 'production' && SAMPLE_PASSWORDS.has(password)) {
      throw new AppError(403, 'SAMPLE_PASSWORD', 'This sample password cannot be used on a live site. Ask an administrator to set a new one.');
    }

    res.json({ data: await startSession(req, res, user, 'password') });
  })
);

/** Tells the sign-in page whether to offer Google. */
authRouter.get('/providers', (_req, res) => {
  res.json({ data: { google: firebaseWebConfig } });
});

authRouter.post(
  '/google',
  limitFailures,
  validateBody(firebaseSignInSchema),
  asyncHandler(async (req, res) => {
    const email = await verifyGoogleSignIn((req.body as { idToken: string }).idToken);
    const user = await prisma.user.findUnique({ where: { email }, include: withPermissions });

    // Google proves who someone is, not that they may come in: an administrator adds them first.
    if (!user) {
      await recordAuditEvent({
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        entityId: email,
        metadata: { email, method: 'google' },
        ipAddress: req.ip,
      });
      throw new AppError(403, 'NO_ACCOUNT', `${email} is not a user here yet. Ask an administrator to add it under Users & Roles.`);
    }

    res.json({ data: await startSession(req, res, user, 'google') });
  })
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      const tokenHash = hashOpaqueToken(rawToken);
      const existing = await prisma.session.findUnique({ where: { tokenHash } });
      if (existing) {
        await prisma.session.delete({ where: { id: existing.id } }).catch(() => undefined);
        await recordAuditEvent({
          actorUserId: existing.userId,
          action: 'AUTH_LOGOUT',
          entityType: 'Session',
          entityId: existing.id,
          ipAddress: req.ip,
        });
      }
    }

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ data: { loggedOut: true } });
  })
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const payload: AuthenticatedUser = {
      id: auth.userId,
      email: auth.email,
      fullName: auth.fullName,
      roleId: auth.roleId,
      roleName: auth.roleName,
      permissions: Array.from(auth.permissions),
      sessionExpiresAt: auth.sessionExpiresAt.toISOString(),
    };
    res.json({ data: payload });
  })
);

authRouter.post(
  '/password-reset/request',
  limitPasswordReset,
  validateBody(passwordResetRequestSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as { email: string };
    if (!mailEnabled) {
      throw new AppError(503, 'EMAIL_OFF', 'Reset codes are not available yet. Ask an administrator to reset your password under Users & Roles.');
    }

    // Answered before the work is done: a slower reply would reveal which addresses have an account.
    inBackground(
      prisma.user
        .findUnique({ where: { email } })
        .then((user) => (user?.isActive ? issueResetCode(user, req.ip) : undefined)),
      'Reset code was not sent'
    );

    res.json({ data: { message: `If ${email} has an account, a 6-digit code is on its way to it.` } });
  })
);

authRouter.post(
  '/password-reset/confirm',
  limitSignIn,
  validateBody(passwordResetConfirmSchema),
  asyncHandler(async (req, res) => {
    const { email, code, newPassword } = req.body as { email: string; code: string; newPassword: string };
    const user = await prisma.user.findUnique({ where: { email } });
    const codeId = user?.isActive ? await checkResetCode(user.id, code) : null;
    if (!user || !codeId) {
      throw new AppError(400, 'INVALID_RESET_CODE', 'That code is wrong or has expired. Check it, or ask for a new one.');
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUniqueOrThrow({ where: { id: codeId } });
      if (record.usedAt) throw new AppError(400, 'INVALID_RESET_CODE', 'That code was already used. Ask for a new one.');
      await tx.passwordResetToken.update({ where: { id: codeId }, data: { usedAt: new Date() } });
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await recordAuditEvent(
        {
          actorUserId: user.id,
          action: 'AUTH_PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: req.ip,
        },
        tx
      );
    });

    res.json({ data: { reset: true } });
  })
);
