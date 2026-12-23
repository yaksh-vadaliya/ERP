import { Router } from 'express';
import { DocumentType } from '@prisma/client';
import { z } from 'zod';
import { PERMISSIONS, updateBusinessSettingsSchema, updateNumberSequenceSchema } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { lowestFreeNumber } from '../../lib/sequence.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get(
  '/business',
  asyncHandler(async (_req, res) => {
    // Read first: an upsert costs several round trips, and the row almost always exists.
    const settings =
      (await prisma.businessSettings.findUnique({ where: { id: 'default' } })) ??
      (await prisma.businessSettings.upsert({ where: { id: 'default' }, update: {}, create: { id: 'default' } }));

    res.json({
      data: {
        ...settings,
        defaultReorderLevel: Number(settings.defaultReorderLevel),
      },
    });
  })
);

settingsRouter.patch(
  '/business',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(updateBusinessSettingsSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateBusinessSettingsSchema>;

    const updated = await prisma.$transaction(async (tx) => {
      const settings = await tx.businessSettings.upsert({
        where: { id: 'default' },
        update: body,
        create: { id: 'default', ...body },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SETTINGS_BUSINESS_UPDATED',
          entityType: 'BusinessSettings',
          entityId: settings.id,
          metadata: {
            businessName: settings.businessName,
            gstin: settings.gstin,
            stateCode: settings.stateCode,
            enableRoundOff: settings.enableRoundOff,
            hasLogo: Boolean(settings.logoUrl),
          },
          ipAddress: req.ip,
        },
        tx
      );

      return settings;
    });

    res.json({
      data: {
        ...updated,
        defaultReorderLevel: Number(updated.defaultReorderLevel),
      },
    });
  })
);

settingsRouter.get(
  '/sequences',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  asyncHandler(async (_req, res) => {
    const sequences = await prisma.numberSequence.findMany({
      orderBy: { docType: 'asc' },
    });
    res.json({ data: sequences });
  })
);

settingsRouter.patch(
  '/sequences/:docType',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(updateNumberSequenceSchema),
  asyncHandler(async (req, res) => {
    const docType = z.nativeEnum(DocumentType).parse(req.params.docType);
    const body = req.body as z.infer<typeof updateNumberSequenceSchema>;

    const existing = await prisma.numberSequence.findUnique({ where: { docType } });
    if (!existing) {
      throw new NotFoundError('Number sequence not found');
    }
    // Going back would repeat a number, and then every new document of this kind would be refused.
    const lowest = await lowestFreeNumber(prisma, docType, body.prefix);
    if (body.nextNumber < lowest) {
      throw new AppError(400, 'NUMBER_ALREADY_USED', `Numbers up to ${lowest - 1} are already used with "${body.prefix}". Use ${lowest} or higher.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const seq = await tx.numberSequence.update({
        where: { docType },
        data: body,
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SETTINGS_SEQUENCE_UPDATED',
          entityType: 'NumberSequence',
          entityId: seq.id,
          metadata: { docType, prefix: seq.prefix, nextNumber: seq.nextNumber, padding: seq.padding },
          ipAddress: req.ip,
        },
        tx
      );

      return seq;
    });

    res.json({ data: updated });
  })
);
