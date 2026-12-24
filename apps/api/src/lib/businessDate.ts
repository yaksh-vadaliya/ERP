const indiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * Today's date in India, as midnight UTC, which is how invoice and due dates are stored.
 * The server runs in UTC, where it is still "yesterday" until 05:30 in India.
 */
export function businessToday(now: Date = new Date()): Date {
  return new Date(indiaDate.format(now));
}
