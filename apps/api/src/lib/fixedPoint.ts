import { Decimal } from 'decimal.js';

/**
 * Prisma has no decimal type for MongoDB. To keep money exact, amounts are stored as
 * whole numbers (1234.56 is stored as 123456) and converted here on the way in and out.
 * Adding whole numbers never picks up floating-point errors, so database totals are exact.
 * Any new money or quantity field in schema.prisma must be listed here.
 */
const HUNDREDTHS = [
  'allocatedAmount',
  'amount',
  'cgstAmount',
  'cgstTotal',
  'creditedAmount',
  'discountAmount',
  'discountTotal',
  'grandTotal',
  'igstAmount',
  'igstTotal',
  'lineTotal',
  'openingBalance',
  'paidAmount',
  'purchaseCost',
  'ratePercent',
  'roundOff',
  'sellingPrice',
  'sgstAmount',
  'sgstTotal',
  'subtotal',
  'taxAmount',
  'taxRatePercent',
  'taxTotal',
  'unitCost',
  'unitPrice',
];
const THOUSANDTHS = [
  'balanceAfter',
  'currentStock',
  'defaultReorderLevel',
  'orderedQty',
  'quantity',
  'quantityDelta',
  'receivedQty',
  'reorderLevel',
];
const SCALE = new Map<string, number>([
  ...HUNDREDTHS.map((f) => [f, 100] as const),
  ...THOUSANDTHS.map((f) => [f, 1000] as const),
]);

/** Fields that hold a calendar day, so the time of day is dropped. */
const DAY_FIELDS = new Set(['dueDate', 'expectedDate', 'expenseDate', 'invoiceDate', 'issueDate', 'orderDate', 'paymentDate', 'receiptDate']);

/** Free-form JSON, which is stored and returned exactly as given. */
const JSON_FIELDS = new Set(['metadata', 'responseBody']);

export const SCALED_FIELDS: ReadonlyMap<string, number> = SCALE;

type Leaf = (value: unknown) => unknown;

function toStored(scale: number): Leaf {
  return (value) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return value;
    const stored = new Decimal(value).mul(scale).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
    if (!Number.isSafeInteger(stored)) throw new RangeError('Number is too large to store exactly');
    return stored;
  };
}

const toDay: Leaf = (value) =>
  value instanceof Date && !Number.isNaN(value.getTime())
    ? new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
    : value;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/** Applies a conversion to a value, or to the operands of a filter or update such as { gte: 10 }. */
function mapLeaves(value: unknown, leaf: Leaf): unknown {
  if (Array.isArray(value)) return value.map((v) => mapLeaves(v, leaf));
  if (isPlainObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapLeaves(v, leaf)]));
  return leaf(value);
}

const OPTIONAL_DAYS = new Set(['dueDate', 'expectedDate']);

/** MongoDB sorts an empty date before every real one, so "before today" would match it. */
function skipEmpty(key: string, value: unknown): unknown {
  if (!OPTIONAL_DAYS.has(key) || !isPlainObject(value) || !('lt' in value || 'lte' in value) || 'not' in value) return value;
  return { ...value, not: null };
}

/**
 * MongoDB runs a case-insensitive "contains" as a regular expression, so characters like
 * ( or + have to be escaped to be searched for. It cannot search for a null character.
 */
const literalText = (text: string) => text.replace(/\0/g, '').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

/** Converts query arguments from the app's numbers to stored numbers. */
export function encodeArgs(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(encodeArgs);
  if (!isPlainObject(value)) return value;
  if (value.mode === 'insensitive' && typeof value.contains === 'string') {
    return { ...value, contains: literalText(value.contains) };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => {
      if (JSON_FIELDS.has(key)) return [key, v];
      const scale = SCALE.get(key);
      if (scale) return [key, mapLeaves(v, toStored(scale))];
      if (DAY_FIELDS.has(key)) return [key, skipEmpty(key, mapLeaves(v, toDay))];
      return [key, encodeArgs(v)];
    })
  );
}

/** Converts query results back, and hides the internal lock counter. */
export function decodeResult(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeResult);
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === 'lockVersion') continue;
    const scale = SCALE.get(key);
    if (JSON_FIELDS.has(key)) out[key] = v;
    else if (scale && typeof v === 'number') out[key] = v / scale;
    else out[key] = decodeResult(v);
  }
  return out;
}
