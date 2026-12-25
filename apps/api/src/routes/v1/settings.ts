import { Router } from 'express';
import { DocumentType } from '@prisma/client';
import { z } from 'zod';
import { PERMISSIONS, updateBusinessSettingsSchema, updateNumberSequenceSchema } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { lowestFreeNumber } from '../../lib/sequence.js';
import { getBusiness } from '../../lib/business.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get(
  '/business',
  asyncHandler(async (_req, res) => {
    const settings = await getBusiness();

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
      const before = await getBusiness(tx);
      if (body.gstRegistered && !before.gstRegistered && !body.gstin) {
        throw new AppError(400, 'GSTIN_REQUIRED', 'Enter your GSTIN to turn on GST');
      }
      const settings = await tx.businessSettings.update({ where: { id: before.id }, data: body });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'SETTINGS_BUSINESS_UPDATED',
          entityType: 'BusinessSettings',
          entityId: settings.id,
          metadata: {
            businessName: settings.businessName,
            gstRegistered: settings.gstRegistered,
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

    const existing = await prisma.numberSequence.findFirst({ where: { docType } });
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
        where: { id: existing.id },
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
