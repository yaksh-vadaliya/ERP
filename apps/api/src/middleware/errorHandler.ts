import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request input',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A record with the same unique identifier already exists',
        details: err.meta,
      },
    });
    return;
  }

  // Unparseable query values (bad date, unknown status) and malformed JSON bodies
  const bodyErrorType = (err as { type?: string } | null)?.type;
  if (err instanceof Prisma.PrismaClientValidationError || bodyErrorType === 'entity.parse.failed') {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request input' },
    });
    return;
  }

  if (bodyErrorType === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
    });
    return;
  }

  // Many people changed the same records at once, and every retry lost the race.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
    res.status(503).json({
      error: { code: 'BUSY', message: 'These records are being changed by someone else. Please try again.' },
    });
    return;
  }

  // The database is down, unreachable or out of free connections.
  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError && ['P1001', 'P1002', 'P1017', 'P2010', 'P2024'].includes(err.code))
  ) {
    console.error('[Database unavailable]', err.message);
    res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Cannot reach the database right now. Please try again in a moment.',
      },
    });
    return;
  }

  console.error('[API Error]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
