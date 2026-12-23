import { z } from 'zod';

const isRealDay = (text: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  // JavaScript turns 30 February into 2 March, so check that the day survived.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) && text >= '2000-01-01' && text <= '2100-12-31';
};

/** A calendar day written as YYYY-MM-DD. */
export const day = (message: string) => z.string().trim().min(1, message).refine(isRealDay, 'Enter a real date (YYYY-MM-DD)');

export const optionalDay = z.string().trim().refine((text) => text === '' || isRealDay(text), 'Enter a real date (YYYY-MM-DD)');

const hasDecimals = (value: number, places: number) => {
  const scaled = value * 10 ** places;
  return Math.abs(scaled - Math.round(scaled)) > 1e-4;
};

/** Quantities are stored with 3 decimals. More would be rounded, and the totals would no longer match. */
export const quantity = (message: string) =>
  z.coerce
    .number()
    .positive(message)
    .max(1_000_000)
    .refine((n) => !hasDecimals(n, 3), 'Use at most 3 decimals');

/** Money is stored in whole paise. */
export const money = (message = 'Amount cannot be negative') =>
  z.coerce
    .number()
    .min(0, message)
    .max(999_999_999)
    .refine((n) => !hasDecimals(n, 2), 'Use at most 2 decimals');

export const positiveMoney = (message: string) => money().refine((n) => n > 0, message);

/** For forms with two dates, when both are given. */
export const inOrder = (first?: string, second?: string) => !first || !second || first <= second;
