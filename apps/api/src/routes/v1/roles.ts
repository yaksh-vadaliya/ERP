import { Router } from 'express';
import { z } from 'zod';
import { createRoleSchema, PERMISSIONS, updateRoleSchema, isFullAccessRole } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const rolesRouter = Router();

/** A custom role must not gain a protected role's level by taking its name. */
function requireUnreservedName(name: string): void {
  if (isFullAccessRole(name) || name === 'OWNER') throw new ConflictError('This role name is reserved');
}

rolesRouter.use(requireAuth, requirePermission(PERMISSIONS.USERS_MANAGE));

rolesRouter.get(
  '/permissions',
  asyncHandler(async (_req, res) => {
    const permissions = await prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { key: 'asc' }],
    });
    res.json({ data: permissions });
  })
);

rolesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const roles = await prisma.role.findMany({
      orderBy: { name: 'asc' },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    res.json({
      data: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.users,
        permissions: r.permissions.map((rp) => rp.permission.key),
      })),
    });
  })
);

rolesRouter.post(
  '/',
  validateBody(createRoleSchema),
  asyncHandler(async (req, res) => {
    const { name, description, permissions } = req.body as {
      name: string;
      description: string;
      permissions: string[];
    };

    const normalizedName = name.toUpperCase();
    requireUnreservedName(normalizedName);
    const existing = await prisma.role.findFirst({ where: { name: normalizedName } });
    if (existing) {
      throw new ConflictError('A role with this name already exists');
    }

    const dbPermissions = await prisma.permission.findMany({
      where: { key: { in: permissions } },
    });

    const created = await prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          name: normalizedName,
          description,
          isSystem: false,
          permissions: {
            createMany: {
              data: dbPermissions.map((p) => ({ permissionId: p.id })),
            },
          },
        },
        include: {
          permissions: { include: { permission: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'ROLE_CREATED',
          entityType: 'Role',
          entityId: role.id,
          metadata: { name: role.name, permissions: dbPermissions.map((p) => p.key) },
          ipAddress: req.ip,
        },
        tx
      );

      return role;
    });

    res.status(201).json({
      data: {
        id: created.id,
        name: created.name,
        description: created.description,
        isSystem: created.isSystem,
        permissions: created.permissions.map((rp) => rp.permission.key),
      },
    });
  })
);

rolesRouter.patch(
  '/:id',
  validateBody(updateRoleSchema),
  asyncHandler(async (req, res) => {
    const id = z.string().uuid('Invalid role id').parse(req.params.id);
    const { name, description, permissions } = req.body as {
      name?: string;
      description?: string;
      permissions?: string[];
    };

    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) {
      throw new NotFoundError('Role not found');
    }

    if (isFullAccessRole(role.name) && permissions !== undefined) {
      throw new AppError(400, 'SYSTEM_ROLE_PROTECTED', 'Administrator role permissions cannot be restricted');
    }

    if (role.isSystem && name !== undefined && name.toUpperCase() !== role.name) {
      throw new AppError(400, 'SYSTEM_ROLE_PROTECTED', 'System role names cannot be renamed');
    }

    if (!role.isSystem && name !== undefined) requireUnreservedName(name.toUpperCase());

    const dbPermissions =
      permissions !== undefined
        ? await prisma.permission.findMany({ where: { key: { in: permissions } } })
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      if (dbPermissions !== null) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (dbPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: dbPermissions.map((p) => ({ roleId: id, permissionId: p.id })),
          });
        }
      }

      const nextRole = await tx.role.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: name.toUpperCase() } : {}),
          ...(description !== undefined ? { description } : {}),
        },
        include: {
          permissions: { include: { permission: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'ROLE_UPDATED',
          entityType: 'Role',
          entityId: nextRole.id,
          metadata: {
            name: nextRole.name,
            permissions: nextRole.permissions.map((rp) => rp.permission.key),
          },
          ipAddress: req.ip,
        },
        tx
      );

      return nextRole;
    });

    res.json({
      data: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        isSystem: updated.isSystem,
        permissions: updated.permissions.map((rp) => rp.permission.key),
      },
    });
  })
);
