import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCALED_FIELDS, decodeResult, encodeArgs } from '../../src/lib/fixedPoint.js';

describe('Fixed-point storage', () => {
  it('stores money as hundredths and quantities as thousandths, in nested writes too', () => {
    expect(
      encodeArgs({ data: { grandTotal: 1234.56, lines: { create: [{ quantity: 2.125, unitPrice: 1.005 }] } } })
    ).toEqual({ data: { grandTotal: 123456, lines: { create: [{ quantity: 2125, unitPrice: 101 }] } } });
  });

  it('converts filters and increments but not selections, sorting or JSON', () => {
    const args = {
      where: { OR: [{ currentStock: { gt: 0, lte: 1.5 } }] },
      data: { receivedQty: { increment: 0.1 } },
      select: { grandTotal: true },
      orderBy: { amount: 'desc' },
      metadata: { amount: 12.5 },
    };
    expect(encodeArgs(args)).toEqual({
      ...args,
      where: { OR: [{ currentStock: { gt: 0, lte: 1500 } }] },
      data: { receivedQty: { increment: 100 } },
    });
  });

  it('returns what was stored, including totals, and hides the lock counter', () => {
    expect(
      decodeResult({ _sum: { grandTotal: 30 }, lines: [{ quantity: 2125 }], lockVersion: 3, metadata: { amount: 5 } })
    ).toEqual({ _sum: { grandTotal: 0.3 }, lines: [{ quantity: 2.125 }], metadata: { amount: 5 } });
  });

  it('keeps only the day of calendar dates', () => {
    expect(encodeArgs({ where: { invoiceDate: { lte: new Date('2026-12-23T18:30:00Z') } } })).toEqual({
      where: { invoiceDate: { lte: new Date('2026-12-23T00:00:00Z') } },
    });
  });

  it('covers every number field in the schema', () => {
    const schema = readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8');
    const fields = new Set([...schema.matchAll(/^\s+(\w+)\s+Float/gm)].map((m) => m[1]));
    expect([...fields].sort()).toEqual([...SCALED_FIELDS.keys()].sort());
  });
});
