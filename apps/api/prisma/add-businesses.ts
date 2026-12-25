import './guard.js'; // first, before anything connects
import { MongoClient } from 'mongodb';
import { SCOPED_MODELS } from '../src/lib/scope.js';
import { FIRST_BUSINESS } from './seed.js';

/**
 * Moves a database from before there were several businesses. Everything in it becomes the
 * first business, and everyone in it keeps their account and role.
 *   npm run db:add-businesses --workspace=@erp/api
 * Make a backup first. Running it again is safe: it only touches records without a business.
 */
async function main() {
  const client = await MongoClient.connect(process.env.DATABASE_URL!);
  try {
    const db = client.db();
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
    const missing = (field: string) => ({ [field]: { $exists: false } });

    const settings = db.collection<{ _id: string }>('BusinessSettings');
    if (!(await settings.findOne({ _id: FIRST_BUSINESS }))) throw new Error('There is no business profile to move. Is this the right database?');
    // It has been charging GST until now, so it carries on doing so.
    await settings.updateMany(missing('gstRegistered'), { $set: { gstRegistered: true } });
    await settings.updateMany(missing('ownerName'), { $set: { ownerName: '' } });
    await settings.updateMany(missing('createdAt'), [{ $set: { createdAt: '$updatedAt' } }]);
    await db.collection('SalesInvoice').updateMany(missing('gstInvoice'), { $set: { gstInvoice: true } });

    let moved = 0;
    for (const name of [...SCOPED_MODELS].filter((n) => n !== 'BusinessSettings' && existing.has(n))) {
      const collection = db.collection(name);
      moved += (await collection.updateMany(missing('businessId'), { $set: { businessId: FIRST_BUSINESS } })).modifiedCount;
      // Codes and numbers used to be unique everywhere. Now they are unique in each business.
      for (const index of await collection.indexes()) {
        if (index.unique && !('businessId' in index.key) && !['User', 'RolePermission'].includes(name)) await collection.dropIndex(index.name!);
      }
    }
    console.log(`Moved ${moved} records in "${db.databaseName}" to the first business.`);
  } finally {
    await client.close();
  }
}

main().catch((err: Error) => {
  console.error('Not finished:', err.message);
  process.exitCode = 1;
});
