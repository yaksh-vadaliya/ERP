import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import {
  firebaseSignInSchema,
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  setupBusinessSchema,
  signUpConfirmSchema,
  signUpRequestSchema,
  type AuthenticatedUser,
  type PermissionKey,
} from '@erp/shared';
import { env, SESSION_COOKIE_NAME } from '../../config/env.js';
import { createBusiness } from '../../lib/businessSetup.js';
import { checkSignUpCode, issueSignUpCode } from '../../lib/signUpCode.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { inBackground } from '../../lib/background.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, ConflictError, UnauthorizedError } from '../../lib/errors.js';
import { mailEnabled } from '../../lib/mail.js';
import { checkResetCode, issueResetCode } from '../../lib/resetCode.js';
import { firebaseWebConfig, verifyGoogleSignIn } from '../../lib/firebase.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { generateOpaqueToken, hashOpaqueToken } from '../../lib/tokens.js';
import { asSystem, inBusiness } from '../../lib/tenant.js';
import { describeAccess, requireAccount } from '../../middleware/auth.js';
import { limitFailures, limitPasswordReset, limitSignIn } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';

export const authRouter = Router();

// Signing in comes before a business is known. These routes only touch accounts and sessions.
authRouter.use((_req, _res, next) => {
  asSystem(async () => next()).catch(next);
});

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
  business: { select: { id: true, businessName: true, gstRegistered: true } },
} satisfies Prisma.UserInclude;

type UserWithPermissions = Prisma.UserGetPayload<{ include: typeof withPermissions }>;

function describeUser(user: UserWithPermissions, sessionExpiresAt: Date): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    ...describeAccess(user),
    permissions: (user.role?.permissions ?? []).map((rp) => rp.permission.key as PermissionKey),
    sessionExpiresAt: sessionExpiresAt.toISOString(),
  };
}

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
      businessId: user.businessId,
      actorUserId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      metadata: { role: user.role?.name ?? null, method },
      ipAddress: req.ip,
    }),
  ]);

  res.cookie(SESSION_COOKIE_NAME, rawToken, buildCookieOptions(expiresAt));

  return describeUser(user, expiresAt);
}

/** A person without a business yet. They set one up after signing in. */
const createAccount = (data: { email: string; fullName: string; passwordHash: string }) =>
  prisma.user.create({ data: { ...data, businessId: null, roleId: null }, include: withPermissions });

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
        businessId: user?.businessId,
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
    const { email, name } = await verifyGoogleSignIn((req.body as { idToken: string }).idToken);
    const find = () => prisma.user.findUnique({ where: { email }, include: withPermissions });
    // Google has verified the address, so a new person gets an account straight away. The random
    // password can't be used; "Forgot password?" lets them choose one.
    const user =
      (await find()) ??
      (await createAccount({ email, fullName: name || email.split('@')[0]!, passwordHash: await hashPassword(generateOpaqueToken(32)) }).catch(async (err) => {
        const made = await find(); // two tabs at once
        if (!made) throw err;
        return made;
      }));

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
        const owner = await prisma.user.findUnique({ where: { id: existing.userId }, select: { businessId: true } });
        await recordAuditEvent({
          businessId: owner?.businessId,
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
  requireAccount,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const payload: AuthenticatedUser = {
      id: auth.userId,
      email: auth.email,
      fullName: auth.fullName,
      roleId: auth.roleId,
      roleName: auth.roleName,
      business: auth.business,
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
          businessId: user.businessId,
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

authRouter.post(
  '/sign-up/request',
  limitPasswordReset,
  validateBody(signUpRequestSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as { email: string };
    if (!mailEnabled) {
      throw new AppError(503, 'EMAIL_OFF', 'Signing up by email is not available yet. Use Continue with Google instead.');
    }
    // Answered before the work is done: a slower reply would reveal which addresses have an account.
    inBackground(issueSignUpCode(email), 'Sign-up code was not sent');
    res.json({ data: { message: `We sent a 6-digit code to ${email}.` } });
  })
);

authRouter.post(
  '/sign-up/confirm',
  limitSignIn,
  validateBody(signUpConfirmSchema),
  asyncHandler(async (req, res) => {
    const { email, code, fullName, password } = req.body as { email: string; code: string; fullName: string; password: string };
    const codeId = await checkSignUpCode(email, code);
    if (!codeId) throw new AppError(400, 'INVALID_CODE', 'That code is wrong or has expired. Check it, or ask for a new one.');

    // Claimed first, so one code can only ever make one account.
    const claimed = await prisma.signUpCode.updateMany({ where: { id: codeId, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count === 0) throw new AppError(400, 'INVALID_CODE', 'That code was already used. Ask for a new one.');
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      throw new ConflictError('This email already has an account. Sign in instead.');
    }

    const user = await createAccount({ email, fullName, passwordHash: await hashPassword(password) });
    res.status(201).json({ data: await startSession(req, res, user, 'password') });
  })
);

/** The first thing a new person does: create their business and become its owner. */
authRouter.post(
  '/setup-business',
  requireAccount,
  validateBody(setupBusinessSchema),
  asyncHandler(async (req, res) => {
    const { invoicePrefix, gstin, ...profile } = req.body as z.output<typeof setupBusinessSchema>;
    const auth = req.auth!;
    const businessId = randomUUID();

    await inBusiness(businessId, () =>
      prisma.$transaction(async (tx) => {
        const { ownerRoleId } = await createBusiness(tx, { ...profile, gstin: profile.gstRegistered ? gstin : '' }, invoicePrefix);
        // Only someone without a business can take one, even if they press the button twice.
        const joined = await asSystem(() =>
          tx.user.updateMany({
            where: { id: auth.userId, OR: [{ businessId: null }, { businessId: { isSet: false } }] },
            data: { businessId, roleId: ownerRoleId },
          })
        );
        if (joined.count === 0) throw new ConflictError('You already have a business');
        await recordAuditEvent(
          {
            actorUserId: auth.userId,
            action: 'BUSINESS_CREATED',
            entityType: 'BusinessSettings',
            entityId: businessId,
            metadata: { businessName: profile.businessName, gstRegistered: profile.gstRegistered },
            ipAddress: req.ip,
          },
          tx
        );
      })
    );

    const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, include: withPermissions });
    res.status(201).json({ data: describeUser(user, auth.sessionExpiresAt) });
  })
);
