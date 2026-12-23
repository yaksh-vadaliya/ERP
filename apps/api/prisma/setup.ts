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
console.log('Database indexes are ready.');
await prisma.$disconnect();
