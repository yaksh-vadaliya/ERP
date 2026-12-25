import './guard.js'; // first, before anything connects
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
      key: { businessId: 1, invoiceNumber: 1 },
      name: 'SalesInvoice_businessId_invoiceNumber_unique',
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
await prisma.$runCommandRaw({
  createIndexes: 'SignUpCode',
  indexes: [{ key: { createdAt: 1 }, name: 'SignUpCode_expiry', expireAfterSeconds: 86_400 }],
});
console.log('Database indexes are ready.');
await prisma.$disconnect();
