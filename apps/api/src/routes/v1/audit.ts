import { Router } from 'express';
import { PERMISSIONS } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';

export const auditRouter = Router();

auditRouter.use(requireAuth, requirePermission(PERMISSIONS.AUDIT_VIEW));

auditRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const action = typeof req.query.action === 'string' && req.query.action.trim() ? req.query.action.trim() : undefined;
    const entityType =
      typeof req.query.entityType === 'string' && req.query.entityType.trim() ? req.query.entityType.trim() : undefined;
    const actorUserId =
      typeof req.query.actorUserId === 'string' && req.query.actorUserId.trim()
        ? req.query.actorUserId.trim()
        : undefined;

    const where = {
      ...(action ? { action: { contains: action, mode: 'insensitive' as const } } : {}),
      ...(entityType ? { entityType } : {}),
      ...(actorUserId ? { actorUserId } : {}),
    };

    const [events, total] = await Promise.all([
      prisma.auditEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: { id: true, email: true, fullName: true },
          },
        },
      }),
      prisma.auditEvent.count({ where }),
    ]);

    res.json({
      data: events,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);
