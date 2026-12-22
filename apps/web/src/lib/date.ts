// Dates in the user's own time zone. toISOString() is UTC, which in India is still
// "yesterday" until 05:30.
const pad = (n: number) => String(n).padStart(2, '0');

export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function localMonthStart(d: Date = new Date()): string {
  return localDate(new Date(d.getFullYear(), d.getMonth(), 1));
}
