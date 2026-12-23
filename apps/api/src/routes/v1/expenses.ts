import { Router } from 'express';
import { DocumentType, ExpenseStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { createExpenseSchema, PERMISSIONS, updateExpenseSchema } from '@erp/shared';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { readSort } from '../../lib/sort.js';
import { lockRows } from '../../lib/locks.js';
import { recordAuditEvent } from '../../lib/audit.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { executeIdempotent } from '../../lib/idempotency.js';
import { round2 } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { allocateNextNumber } from '../../lib/sequence.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const expensesRouter = Router();
const uuidParam = z.string().uuid('Invalid expense id');

expensesRouter.use(requireAuth);

async function requireUsable(categoryId?: string, paymentMethodId?: string): Promise<void> {
  const [category, method] = await Promise.all([
    categoryId ? prisma.expenseCategory.findUnique({ where: { id: categoryId } }) : undefined,
    paymentMethodId ? prisma.paymentMethod.findUnique({ where: { id: paymentMethodId } }) : undefined,
  ]);
  if (categoryId && (!category || category.isArchived)) throw new AppError(400, 'INVALID_CATEGORY', 'Invalid expense category');
  if (paymentMethodId && (!method || method.isArchived)) throw new AppError(400, 'INVALID_METHOD', 'Invalid payment method');
}

expensesRouter.get(
  '/',
  requirePermission(PERMISSIONS.EXPENSES_VIEW),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryId = typeof req.query.categoryId === 'string' && req.query.categoryId ? req.query.categoryId : undefined;
    const status = typeof req.query.status === 'string' && req.query.status ? (req.query.status as ExpenseStatus) : undefined;
    const from = typeof req.query.from === 'string' && req.query.from ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? new Date(req.query.to) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ExpenseWhereInput = {
      ...(categoryId ? { categoryId } : {}),
      ...(status ? { status } : {}),
      ...(from || to
        ? {
            expenseDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { expenseNumber: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { reference: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: readSort<Prisma.ExpenseOrderByWithRelationInput>(req, {
          number: (dir) => ({ expenseNumber: dir }),
          date: (dir) => ({ expenseDate: dir }),
          category: (dir) => ({ category: { name: dir } }),
          amount: (dir) => ({ amount: dir }),
        }, [{ expenseDate: 'desc' }, { createdAt: 'desc' }]),
        include: {
          category: { select: { id: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
        },
      }),
      prisma.expense.count({ where }),
    ]);

    res.json({
      data: rows.map((e) => ({
        ...e,
        expenseDate: e.expenseDate.toISOString().slice(0, 10),
        amount: Number(e.amount),
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

expensesRouter.post(
  '/',
  requirePermission(PERMISSIONS.EXPENSES_MANAGE),
  validateBody(createExpenseSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createExpenseSchema>;

    if (input.postImmediately && !req.auth!.permissions.has(PERMISSIONS.EXPENSES_POST)) {
      throw new AppError(403, 'FORBIDDEN', 'You lack permission to post expenses immediately');
    }

    await requireUsable(input.categoryId, input.paymentMethodId);

    const status = input.postImmediately ? ExpenseStatus.POSTED : ExpenseStatus.DRAFT;

    const created = await prisma.$transaction(async (tx) => {
      const expenseNumber = await allocateNextNumber(tx, DocumentType.EXPENSE);
      const expense = await tx.expense.create({
        data: {
          expenseNumber,
          expenseDate: new Date(input.expenseDate),
          categoryId: input.categoryId,
          amount: round2(input.amount),
          paymentMethodId: input.paymentMethodId,
          reference: input.reference ?? '',
          description: input.description,
          attachmentPath: input.attachmentPath ?? '',
          status,
          postedAt: status === ExpenseStatus.POSTED ? new Date() : null,
          createdById: req.auth!.userId,
        },
        include: {
          category: { select: { id: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: status === ExpenseStatus.POSTED ? 'EXPENSE_POSTED' : 'EXPENSE_DRAFT_CREATED',
          entityType: 'Expense',
          entityId: expense.id,
          metadata: { expenseNumber, amount: Number(expense.amount) },
          ipAddress: req.ip,
        },
        tx
      );

      return expense;
    });

    res.status(201).json({
      data: {
        ...created,
        expenseDate: created.expenseDate.toISOString().slice(0, 10),
        amount: Number(created.amount),
      },
    });
  })
);

expensesRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.EXPENSES_MANAGE),
  validateBody(updateExpenseSchema),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const input = req.body as z.infer<typeof updateExpenseSchema>;

    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Expense not found');
    // An unchanged category or method may have been archived since, and that is fine.
    await requireUsable(
      input.categoryId === existing.categoryId ? undefined : input.categoryId,
      input.paymentMethodId === existing.paymentMethodId ? undefined : input.paymentMethodId
    );

    const updated = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'Expense', [id]);
      const current = await tx.expense.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (current.status !== ExpenseStatus.DRAFT) {
        throw new AppError(400, 'EXPENSE_NOT_DRAFT', 'Only DRAFT expenses can be edited');
      }
      const expense = await tx.expense.update({
        where: { id },
        data: {
          ...(input.expenseDate ? { expenseDate: new Date(input.expenseDate) } : {}),
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
          ...(input.amount !== undefined ? { amount: round2(input.amount) } : {}),
          ...(input.paymentMethodId ? { paymentMethodId: input.paymentMethodId } : {}),
          ...(input.reference !== undefined ? { reference: input.reference } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.attachmentPath !== undefined ? { attachmentPath: input.attachmentPath } : {}),
        },
        include: {
          category: { select: { id: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
        },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'EXPENSE_UPDATED',
          entityType: 'Expense',
          entityId: id,
          metadata: { expenseNumber: expense.expenseNumber, amount: Number(expense.amount) },
          ipAddress: req.ip,
        },
        tx
      );
      return expense;
    });

    res.json({
      data: {
        ...updated,
        expenseDate: updated.expenseDate.toISOString().slice(0, 10),
        amount: Number(updated.amount),
      },
    });
  })
);

expensesRouter.post(
  '/:id/post',
  requirePermission(PERMISSIONS.EXPENSES_POST),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);

    await executeIdempotent(req, res, 200, async (tx) => {
      await lockRows(tx, 'Expense', [id]);
      const existing = await tx.expense.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError('Expense not found');
      if (existing.status !== ExpenseStatus.DRAFT) {
        throw new AppError(400, 'INVALID_STATUS', 'Only DRAFT expenses can be posted');
      }

      const posted = await tx.expense.update({
        where: { id },
        data: { status: ExpenseStatus.POSTED, postedAt: new Date() },
        include: {
          category: { select: { id: true, name: true } },
          paymentMethod: { select: { id: true, name: true } },
        },
      });

      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'EXPENSE_POSTED',
          entityType: 'Expense',
          entityId: posted.id,
          metadata: { expenseNumber: posted.expenseNumber, amount: Number(posted.amount) },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        ...posted,
        expenseDate: posted.expenseDate.toISOString().slice(0, 10),
        amount: Number(posted.amount),
      };
    });
  })
);

expensesRouter.post(
  '/:id/cancel',
  requirePermission(PERMISSIONS.EXPENSES_POST),
  asyncHandler(async (req, res) => {
    const id = uuidParam.parse(req.params.id);
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Expense not found');

    const cancelled = await prisma.$transaction(async (tx) => {
      await lockRows(tx, 'Expense', [id]);
      const current = await tx.expense.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (current.status === ExpenseStatus.CANCELLED) {
        throw new AppError(400, 'ALREADY_CANCELLED', 'Expense is already cancelled');
      }
      const exp = await tx.expense.update({
        where: { id },
        data: { status: ExpenseStatus.CANCELLED },
      });
      await recordAuditEvent(
        {
          actorUserId: req.auth!.userId,
          action: 'EXPENSE_CANCELLED',
          entityType: 'Expense',
          entityId: exp.id,
          metadata: { expenseNumber: exp.expenseNumber },
          ipAddress: req.ip,
        },
        tx
      );
      return exp;
    });

    res.json({
      data: {
        ...cancelled,
        expenseDate: cancelled.expenseDate.toISOString().slice(0, 10),
        amount: Number(cancelled.amount),
      },
    });
  })
);
