import type { NextFunction, Request, Response } from 'express';
import type { PermissionKey } from '@erp/shared';
import { SESSION_COOKIE_NAME } from '../config/env.js';
import { AppError, ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import { createCache } from '../lib/cache.js';
import { prisma } from '../lib/prisma.js';
import { inBusiness } from '../lib/tenant.js';
import { hashOpaqueToken } from '../lib/tokens.js';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
  /** Null until the person has set up a business. */
  business: { id: string; name: string; gstRegistered: boolean } | null;
  businessId: string | null;
  permissions: Set<PermissionKey>;
  sessionId: string;
  sessionExpiresAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** The role and business of a user, in the form the app uses. */
export function describeAccess(user: {
  roleId: string | null;
  role: { name: string } | null;
  business: { id: string; businessName: string; gstRegistered: boolean } | null;
}) {
  const { business } = user;
  return {
    roleId: user.roleId ?? '',
    roleName: user.role?.name ?? '',
    business: business && { id: business.id, name: business.businessName, gstRegistered: business.gstRegistered },
  };
}

const sessions = createCache<AuthContext>(undefined, 'access');
const responses = createCache<unknown>();

/** For someone who has signed in but may not have a business yet. It gives no access to business data. */
export function requireAccount(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, next).catch(next);
}

/** Lets a signed-in member of a business in, and limits everything that follows to that business. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  requireAccount(req, res, (err?: unknown) => {
    if (err) return next(err);
    const { businessId } = req.auth!;
    if (!businessId) return next(new AppError(403, 'SETUP_REQUIRED', 'Set up your business first'));
    inBusiness(businessId, () => respondFromCache(req, res, next));
  });
}

async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawToken) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  const tokenHash = hashOpaqueToken(rawToken);
  const known = sessions.get(tokenHash);
  if (known && known.sessionExpiresAt > new Date()) {
    req.auth = known;
    next();
    return;
  }

  const mark = sessions.mark();
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          business: { select: { id: true, businessName: true, gstRegistered: true } },
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session) {
    res.clearCookie(SESSION_COOKIE_NAME);
    next(new UnauthorizedError('Session is invalid'));
    return;
  }

  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    res.clearCookie(SESSION_COOKIE_NAME);
    next(new UnauthorizedError('Session has expired'));
    return;
  }

  if (!session.user.isActive) {
    next(new UnauthorizedError('Account is disabled'));
    return;
  }

  const auth: AuthContext = {
    userId: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    ...describeAccess(session.user),
    businessId: session.user.businessId,
    permissions: new Set((session.user.role?.permissions ?? []).map((rp) => rp.permission.key as PermissionKey)),
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt,
  };
  req.auth = auth;
  sessions.set(tokenHash, auth, mark);

  next();
}

/**
 * Replays a recent successful GET for the same session and address. Permissions
 * can't have changed in between, because any change empties the cache.
 */
function respondFromCache(req: Request, res: Response, next: NextFunction): void {
  if (req.method !== 'GET') {
    next();
    return;
  }
  const key = `${req.auth!.sessionId} ${req.originalUrl}`;
  const hit = responses.get(key);
  if (hit !== undefined) {
    res.json(hit);
    return;
  }
  const mark = responses.mark();
  const send = res.json.bind(res);
  res.json = (body: unknown) => {
    if (res.statusCode === 200) responses.set(key, body, mark);
    return send(body);
  };
  next();
}

export function requirePermission(...required: PermissionKey[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const hasAll = required.every((perm) => req.auth!.permissions.has(perm));
    if (!hasAll) {
      next(new ForbiddenError('Insufficient permissions for this action'));
      return;
    }

    next();
  };
}
