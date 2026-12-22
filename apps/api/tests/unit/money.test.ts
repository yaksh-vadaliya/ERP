import { describe, expect, it } from 'vitest';
import { calculateLineAmounts, computeRoundOff } from '../../src/lib/money.js';

describe('M5 Decimal Money & GST Calculation Unit Tests', () => {
  it('splits intra-state GST cleanly into CGST and SGST without paisa drift', () => {
    const res = calculateLineAmounts({
      quantity: 1,
      unitPrice: 111,
      discountAmount: 0,
      taxRatePercent: 5,
      isInterState: false,
    });
    // 111 * 5% = 5.55 -> 2.78 + 2.77 = 5.55
    expect(res.taxableAmount).toBe(111);
    expect(res.taxAmount).toBe(5.55);
    expect(res.cgstAmount).toBe(2.78);
    expect(res.sgstAmount).toBe(2.77);
    expect(res.igstAmount).toBe(0);
    expect(res.lineTotal).toBe(116.55);
  });

  it('applies inter-state IGST and line discount correctly', () => {
    const res = calculateLineAmounts({
      quantity: 3,
      unitPrice: 200,
      discountAmount: 50,
      taxRatePercent: 18,
      isInterState: true,
    });
    expect(res.taxableAmount).toBe(550);
    expect(res.igstAmount).toBe(99);
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.lineTotal).toBe(649);
  });

  it('rejects discount exceeding gross amount and computes rupee round-off', () => {
    expect(() =>
      calculateLineAmounts({
        quantity: 1,
        unitPrice: 100,
        discountAmount: 120,
        taxRatePercent: 18,
        isInterState: false,
      })
    ).toThrow();

    expect(computeRoundOff(116.55, true)).toEqual({ roundOff: 0.45, grandTotal: 117 });
    expect(computeRoundOff(116.55, false)).toEqual({ roundOff: 0, grandTotal: 116.55 });
  });
});
