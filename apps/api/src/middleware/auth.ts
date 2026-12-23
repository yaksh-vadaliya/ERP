import type { NextFunction, Request, Response } from 'express';
import type { PermissionKey } from '@erp/shared';
import { SESSION_COOKIE_NAME } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import { createCache } from '../lib/cache.js';
import { prisma } from '../lib/prisma.js';
import { hashOpaqueToken } from '../lib/tokens.js';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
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

const sessions = createCache<AuthContext>(undefined, 'access');
const responses = createCache<unknown>();

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, next).catch(next);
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
    respondFromCache(tokenHash, req, res, next);
    return;
  }

  const mark = sessions.mark();
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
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

  req.auth = {
    userId: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    roleId: session.user.roleId,
    roleName: session.user.role.name,
    permissions: new Set(session.user.role.permissions.map((rp) => rp.permission.key as PermissionKey)),
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt,
  };
  sessions.set(tokenHash, req.auth, mark);

  respondFromCache(tokenHash, req, res, next);
}

/**
 * Replays a recent successful GET for the same session and address. Permissions
 * can't have changed in between, because any change empties the cache.
 */
function respondFromCache(tokenHash: string, req: Request, res: Response, next: NextFunction): void {
  if (req.method !== 'GET') {
    next();
    return;
  }
  const key = `${tokenHash} ${req.originalUrl}`;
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
