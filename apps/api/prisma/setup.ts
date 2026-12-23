import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';

/**
 * Adds what schema.prisma cannot express. Run it after `prisma db push` (npm run db:setup
 * does both); running it again is safe.
 */
// Drafts have no invoice number yet. A normal unique index would treat them as duplicates.
await prisma.$runCommandRaw({
  createIndexes: 'SalesInvoice',
  indexes: [
    {
      key: { invoiceNumber: 1 },
      name: 'SalesInvoice_invoiceNumber_unique',
      unique: true,
      partialFilterExpression: { invoiceNumber: { $type: 'string' } },
    },
  ],
});
// Sign-in attempt counters delete themselves once their time is up.
await prisma.$runCommandRaw({
  createIndexes: 'RateLimit',
  indexes: [{ key: { resetAt: 1 }, name: 'RateLimit_expiry', expireAfterSeconds: 0 }],
});
console.log('Database indexes are ready.');
await prisma.$disconnect();
