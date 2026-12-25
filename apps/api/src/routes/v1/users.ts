import { Router } from 'express';
import { z } from 'zod';
import { createUserSchema, PERMISSIONS, roleLevel, updateUserSchema } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { asSystem } from '../../lib/tenant.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requirePermission(PERMISSIONS.USERS_MANAGE));

/** Stops people from managing someone above them, or handing out a role above their own. */
function requireLevel(actorRole: string, otherRole: string): void {
  if (roleLevel(otherRole) > roleLevel(actorRole)) {
    throw new ForbiddenError(`Only a ${otherRole} can manage ${otherRole} users`);
  }
}

usersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            { fullName: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          role: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      data: users,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

usersRouter.post(
  '/',
  validateBody(createUserSchema),
  asyncHandler(async (req, res) => {
    const { email, fullName, password, roleId, isActive } = req.body as {
      email: string;
      fullName: string;
      password: string;
      roleId: string;
      isActive: boolean;
    };

    const existing = await asSystem(() => prisma.user.findUnique({ where: { email } })); // an email can belong to one business only
    if (existing) {
      throw new ConflictError(
        existing.businessId === req.auth!.businessId ? 'A user with this email already exists' : 'This email already has its own Khatavo account. Use a different one.'
      );
    }

    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundError('Selected role not found');
    }
    requireLevel(req.auth!.roleName, role.name);

    const passwordHash = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          roleId,
          isActive,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          isActive: true,
          createdAt: true,
          role: { select: { id: true, name: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'USER_CREATED',
          entityType: 'User',
          entityId: user.id,
          metadata: { email: user.email, roleName: role.name, isActive: user.isActive },
          ipAddress: req.ip,
        },
        tx
      );

      return user;
    });

    res.status(201).json({ data: created });
  })
);

usersRouter.patch(
  '/:id',
  validateBody(updateUserSchema),
  asyncHandler(async (req, res) => {
    const id = z.string().uuid('Invalid user id').parse(req.params.id);
    const { fullName, roleId, isActive, password } = req.body as {
      fullName?: string;
      roleId?: string;
      isActive?: boolean;
      password?: string;
    };

    const target = await prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!target) {
      throw new NotFoundError('User not found');
    }
    requireLevel(req.auth!.roleName, target.role?.name ?? '');

    if (id === req.auth!.userId && isActive === false) {
      throw new AppError(400, 'SELF_DEACTIVATION_BLOCKED', 'You cannot deactivate your own active account');
    }

    if (id === req.auth!.userId && roleId !== undefined && roleId !== target.roleId) {
      throw new AppError(400, 'SELF_ROLE_CHANGE_BLOCKED', 'You cannot change your own role');
    }

    if (roleId) {
      const role = await prisma.role.findUnique({ where: { id: roleId } });
      if (!role) {
        throw new NotFoundError('Selected role not found');
      }
      requireLevel(req.auth!.roleName, role.name);
    }

    const passwordHash = password ? await hashPassword(password) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(fullName !== undefined ? { fullName } : {}),
          ...(roleId !== undefined ? { roleId } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
          ...(passwordHash !== undefined ? { passwordHash } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          role: { select: { id: true, name: true } },
        },
      });

      if (isActive === false || passwordHash !== undefined || roleId !== undefined) {
        // Force session invalidation when deactivated, password reset by admin, or role changed
        if (isActive === false || passwordHash !== undefined) {
          await tx.session.deleteMany({ where: { userId: id } });
        }
      }

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: user.id,
          metadata: {
            fullNameUpdated: fullName !== undefined,
            roleId: user.role?.id,
            roleName: user.role?.name,
            isActive: user.isActive,
            passwordReset: password !== undefined,
          },
          ipAddress: req.ip,
        },
        tx
      );

      return user;
    });

    res.json({ data: updated });
  })
);
