import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { SCOPED_MODELS, scopeArgs } from '../../src/lib/scope.js';
import { prisma } from '../../src/lib/prisma.js';
import { currentBusinessId, inBusiness } from '../../src/lib/tenant.js';

describe('Keeping businesses apart in the database layer', () => {
  it('covers every model except accounts, sessions, codes and the permission list', () => {
    const shared = Prisma.dmmf.datamodel.models.map((m) => m.name).filter((name) => !SCOPED_MODELS.has(name));
    // Adding a model here means every business can see it. Be sure.
    expect(shared.sort()).toEqual(['PasswordResetToken', 'Permission', 'Session', 'SignUpCode']);
  });

  it('refuses to query business data when no business is selected', async () => {
    await expect(prisma.customer.findMany()).rejects.toThrow('outside a business');
    await expect(prisma.user.count()).rejects.toThrow('outside a business');
    expect(() => currentBusinessId()).toThrow();
  });

  it.each(['findMany', 'findUnique', 'findFirst', 'count', 'aggregate', 'groupBy', 'updateMany', 'deleteMany', 'delete'])('limits %s', (operation) => {
    expect(scopeArgs('Customer', operation, undefined, 'b1')).toMatchObject({ where: { businessId: 'b1' } });
    expect(scopeArgs('Customer', operation, { where: { id: 'x', businessId: 'b2' } }, 'b1')).toMatchObject({ where: { id: 'x', businessId: 'b1' } });
  });

  it('marks new records, and the records created inside them', () => {
    expect(scopeArgs('SalesInvoice', 'create', { data: { businessId: 'b2', lines: { create: [{ quantity: 1 }] } } }, 'b1')).toEqual({
      data: { businessId: 'b1', lines: { create: [{ quantity: 1, businessId: 'b1' }] } },
    });
    expect(scopeArgs('Category', 'createMany', { data: [{ name: 'a' }] }, 'b1')).toEqual({ data: [{ name: 'a', businessId: 'b1' }] });
  });

  it('does not allow a record to move, or to be linked without a check', () => {
    expect(() => scopeArgs('Customer', 'update', { where: { id: 'x' }, data: { businessId: 'b2' } }, 'b1')).toThrow('cannot be changed');
    expect(() => scopeArgs('SalesInvoice', 'update', { where: { id: 'x' }, data: { customer: { connect: { id: 'y' } } } }, 'b1')).toThrow('not allowed');
  });

  it('keeps simultaneous requests apart', async () => {
    const seen = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        inBusiness(`b${i}`, async () => {
          await new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
          return currentBusinessId() === `b${i}`;
        })
      )
    );
    expect(seen.every(Boolean)).toBe(true);
  });
});
