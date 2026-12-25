import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Behaviour that MongoDB does not give for free. */
describe.skipIf(!process.env.DATABASE_URL)('MongoDB storage', () => {
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let customerId: string;
  let userId: string;
  const run = Date.now();
  const yesterday = new Date(Date.now() - 86_400_000);

  beforeAll(async () => {
    const [db, { seedDatabase }] = await Promise.all([
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    userId = (await prisma.user.findFirstOrThrow()).id;
    customerId = (await prisma.customer.create({ data: { code: `MDB-${run}`, name: `Mongo ${run}` } })).id;
  });

  afterAll(() => prisma?.$disconnect());

  const invoice = (data: { invoiceNumber?: string; dueDate?: Date | null } = {}) =>
    prisma.salesInvoice.create({
      data: { customerId, invoiceDate: new Date(), createdById: userId, grandTotal: 0.1, ...data },
    });

  it('allows many drafts without a number but never a repeated number', async () => {
    await invoice();
    await invoice();
    await invoice({ invoiceNumber: `T-${run}` });
    await expect(invoice({ invoiceNumber: `T-${run}` })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('does not treat an invoice without a due date as overdue', async () => {
    const [missing, none, late] = [await invoice(), await invoice({ dueDate: null }), await invoice({ dueDate: yesterday })];
    const overdue = await prisma.salesInvoice.findMany({
      where: { id: { in: [missing.id, none.id, late.id] }, dueDate: { lt: new Date() } },
    });
    expect(overdue.map((i) => i.id)).toEqual([late.id]);
  });

  it('adds up amounts exactly and hides internal fields', async () => {
    const own = await prisma.customer.create({ data: { code: `SUM-${run}`, name: 'Sum' } });
    for (const grandTotal of [0.1, 0.2, 1234567.89]) {
      const made = await prisma.salesInvoice.create({
        data: { customerId: own.id, invoiceDate: new Date(), createdById: userId, grandTotal },
      });
      expect(made.grandTotal).toBe(grandTotal);
      expect(made).not.toHaveProperty('lockVersion');
    }
    const total = await prisma.salesInvoice.aggregate({ where: { customerId: own.id }, _sum: { grandTotal: true } });
    expect(total._sum.grandTotal).toBe(1234568.19);
  });

  it('compares stock with the reorder level and applies defaults', async () => {
    const [category, unit, taxRate] = [
      await prisma.category.findFirstOrThrow(),
      await prisma.unitOfMeasure.findFirstOrThrow(),
      await prisma.taxRate.findFirstOrThrow(),
    ];
    const make = (currentStock: number) =>
      prisma.product.create({
        data: {
          sku: `MDB-${randomUUID()}`, name: 'x', categoryId: category.id, unitId: unit.id, taxRateId: taxRate.id,
          purchaseCost: 1, sellingPrice: 2, currentStock,
        },
      });
    const low = await make(4.999);
    const fine = await make(5.001);
    expect(low.reorderLevel).toBe(5);
    const found = await prisma.product.findMany({
      where: { id: { in: [low.id, fine.id] }, currentStock: { lte: prisma.product.fields.reorderLevel } },
    });
    expect(found.map((p) => p.id)).toEqual([low.id]);
  });

  it('retries transactions that collide instead of losing an update', async () => {
    // Its own record: other tests may be using the shared number counters.
    const { id } = await prisma.customer.create({ data: { code: `RTY-${randomUUID()}`, name: 'Retry' } });
    await Promise.all(
      Array.from({ length: 6 }, () =>
        prisma.$transaction(async (tx) => {
          const now = await tx.customer.findUniqueOrThrow({ where: { id } });
          await tx.customer.update({ where: { id }, data: { openingBalance: Number(now.openingBalance) + 1 } });
        })
      )
    );
    const after = await prisma.customer.findUniqueOrThrow({ where: { id } });
    expect(after.openingBalance).toBe(6);
  });
});
