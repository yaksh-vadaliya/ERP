import { describe, expect, it } from 'vitest';
import { businessToday } from '../../src/lib/businessDate.js';
import { getStockStatus } from '../../src/lib/stock.js';

describe('Low-stock rule (scope section 4)', () => {
  it.each([
    [6, 5, 'IN_STOCK'],
    [5.001, 5, 'IN_STOCK'],
    [5, 5, 'LOW_STOCK'],
    [0.001, 5, 'LOW_STOCK'],
    [0, 5, 'OUT_OF_STOCK'],
    [-1, 5, 'OUT_OF_STOCK'],
    [1, 0, 'IN_STOCK'],
    [0, 0, 'OUT_OF_STOCK'],
  ])('%d in stock with a minimum of %d is %s', (stock, minimum, status) => {
    expect(getStockStatus(stock, minimum)).toBe(status);
  });
});

describe('Today, for due dates', () => {
  it.each([
    ['2026-12-23T18:29:59Z', '2026-12-23'],
    ['2026-12-23T18:30:00Z', '2026-12-24'],
    ['2026-12-31T20:00:00Z', '2027-01-01'],
    ['2026-12-24T12:00:00Z', '2026-12-24'],
  ])('at %s it is %s in India', (now, day) => {
    expect(businessToday(new Date(now)).toISOString()).toBe(`${day}T00:00:00.000Z`);
  });
});
