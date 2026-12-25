import './guard.js'; // first, before anything connects
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { BSON, MongoClient, type Document } from 'mongodb';

/**
 * Loads a backup made by backup.ts into the database in DATABASE_URL.
 *   npm run db:restore --workspace=@erp/api -- backups/khatavo_....jsonl.gz [--replace]
 * It refuses to touch a database that already has records unless you add --replace, which
 * deletes them first. Everyone has to sign in again afterwards.
 */
type Line = { c?: string; d?: Document; format?: string; end?: boolean; counts?: Record<string, number> };

async function* read(file: string): AsyncGenerator<Line> {
  const input = createReadStream(file);
  const gunzip = createGunzip();
  input.on('error', (err) => gunzip.destroy(err));
  for await (const line of createInterface({ input: input.pipe(gunzip), crlfDelay: Infinity })) {
    if (line) yield BSON.EJSON.parse(line, { relaxed: false }) as Line;
  }
}

/** Reads the file to the end before anything is deleted, so a damaged backup changes nothing. */
async function check(file: string): Promise<Record<string, number>> {
  const seen: Record<string, number> = {};
  let first = true;
  let expected: Record<string, number> | undefined;
  for await (const line of read(file)) {
    if (first && line.format !== 'khatavo-backup') throw new Error('This is not a Khatavo backup file');
    first = false;
    if (line.c) seen[line.c] = (seen[line.c] ?? 0) + 1;
    if (line.end) expected = Object.fromEntries(Object.entries(line.counts!).map(([k, v]) => [k, Number(v)]));
  }
  if (!expected) throw new Error('The backup file is incomplete');
  for (const [name, count] of Object.entries(expected)) {
    if ((seen[name] ?? 0) !== count) throw new Error(`The backup file is damaged (${name})`);
  }
  return expected;
}

async function main() {
  const args = process.argv.slice(2);
  const replace = args.includes('--replace');
  const path = args.find((a) => !a.startsWith('--'));
  if (!path) throw new Error('Name the backup file to restore');
  const file = resolve(process.env.INIT_CWD ?? '.', path);
  const expected = await check(file);

  const client = await MongoClient.connect(process.env.DATABASE_URL!);
  try {
    const db = client.db();
    const existing = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.'));
    for (const name of existing) {
      if (!replace && (await db.collection(name).findOne({}, { projection: { _id: 1 } }))) {
        throw new Error(`The database "${db.databaseName}" already has records. Add --replace to delete them and restore this backup.`);
      }
    }
    // Emptying keeps the indexes that db:setup made.
    for (const name of existing) await db.collection(name).deleteMany({});

    let name = '';
    let batch: Document[] = [];
    const flush = async () => {
      if (batch.length > 0) await db.collection(name).insertMany(batch);
      batch = [];
    };
    for await (const line of read(file)) {
      if (!line.c) continue;
      if (line.c !== name || batch.length >= 500) await flush();
      name = line.c;
      batch.push(line.d!);
    }
    await flush();

    for (const [collection, count] of Object.entries(expected)) {
      const actual = await db.collection(collection).countDocuments();
      if (actual !== count) throw new Error(`${collection} has ${actual} records instead of ${count}`);
    }
    const total = Object.values(expected).reduce((a, b) => a + b, 0);
    console.log(`Restored ${total} records into "${db.databaseName}". Every collection has the right number of records.`);
  } finally {
    await client.close();
  }
}

main().catch((err: Error) => {
  console.error('Restore failed:', err.message);
  process.exitCode = 1;
});
