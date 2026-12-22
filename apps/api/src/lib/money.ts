import { Decimal } from 'decimal.js';
import { AppError } from './errors.js';

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export function round2(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function round3(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
}

export interface LineCalcInput {
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRatePercent: number;
  isInterState: boolean;
}

export interface LineCalcResult {
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export function calculateLineAmounts(input: LineCalcInput): LineCalcResult {
  const qty = new Decimal(input.quantity);
  const price = new Decimal(input.unitPrice);
  const gross = qty.mul(price).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const discount = new Decimal(input.discountAmount || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  if (discount.gt(gross)) {
    throw new AppError(400, 'INVALID_DISCOUNT', 'Line discount cannot exceed line gross amount');
  }

  const taxable = gross.minus(discount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const taxTotal = taxable
    .mul(new Decimal(input.taxRatePercent))
    .div(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  let cgst = new Decimal(0);
  let sgst = new Decimal(0);
  let igst = new Decimal(0);

  if (input.isInterState) {
    igst = taxTotal;
  } else {
    cgst = taxTotal.div(2).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    sgst = taxTotal.minus(cgst).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  const lineTotal = taxable.plus(taxTotal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    grossAmount: gross.toNumber(),
    discountAmount: discount.toNumber(),
    taxableAmount: taxable.toNumber(),
    cgstAmount: cgst.toNumber(),
    sgstAmount: sgst.toNumber(),
    igstAmount: igst.toNumber(),
    taxAmount: taxTotal.toNumber(),
    lineTotal: lineTotal.toNumber(),
  };
}

export function computeRoundOff(rawTotal: number, enableRoundOff: boolean): {
  roundOff: number;
  grandTotal: number;
} {
  const raw = new Decimal(rawTotal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (!enableRoundOff) {
    return { roundOff: 0, grandTotal: raw.toNumber() };
  }
  const rounded = raw.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const roundOff = rounded.minus(raw).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    roundOff: roundOff.toNumber(),
    grandTotal: rounded.toNumber(),
  };
}
