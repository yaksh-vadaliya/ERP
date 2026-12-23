import { waitUntil } from '@vercel/functions';

/**
 * Work that finishes after the answer was sent. On Vercel the function may be paused as soon
 * as it answers, so it has to be told to wait. Anywhere else this changes nothing.
 */
export function inBackground(work: Promise<unknown>, label: string): void {
  waitUntil(work.catch((err: Error) => console.error(`[${label}]`, err.message)));
}
