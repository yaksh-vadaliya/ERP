import 'dotenv/config';
import { chmod, mkdir, rename } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { BSON, MongoClient, type ClientSession, type Db } from 'mongodb';

/**
 * Saves the whole database to one compressed file.
 *   npm run db:backup --workspace=@erp/api -- [folder]
 * Sign-in sessions and email codes are left out: they are short-lived and should not be kept.
 * The file holds business data and password hashes, so store it somewhere private.
 */
const SKIP = new Set(['Session', 'PasswordResetToken', 'SignUpCode', 'RateLimit']);

async function* lines(db: Db, session: ClientSession, counts: Record<string, number>) {
  yield JSON.stringify({ format: 'khatavo-backup', version: 1, createdAt: new Date().toISOString() }) + '\n';
  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !SKIP.has(name) && !name.startsWith('system.'))
    .sort();
  for (const name of names) {
    counts[name] = 0;
    // Keep the exact stored number types, and read everything as of one moment.
    for await (const doc of db.collection(name).find({}, { session, promoteValues: false, sort: { _id: 1 } })) {
      counts[name] += 1;
      yield BSON.EJSON.stringify({ c: name, d: doc }, { relaxed: false }) + '\n';
    }
  }
  yield JSON.stringify({ end: true, counts }) + '\n';
}

async function main() {
  const folder = resolve(process.env.INIT_CWD ?? '.', process.argv[2] ?? 'backups');
  await mkdir(folder, { recursive: true });
  const file = join(folder, `khatavo_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jsonl.gz`);
  const client = await MongoClient.connect(process.env.DATABASE_URL!);
  try {
    const counts: Record<string, number> = {};
    await client.withSession({ snapshot: true }, async (session) => {
      await pipeline(Readable.from(lines(client.db(), session, counts)), createGzip(), createWriteStream(`${file}.partial`, { mode: 0o600 }));
    });
    await chmod(`${file}.partial`, 0o600);
    await rename(`${file}.partial`, file); // only complete backups get the final name
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    console.log(`Saved ${total} records from ${Object.keys(counts).length} collections to ${file}`);
  } finally {
    await client.close();
  }
}

main().catch((err: Error) => {
  console.error('Backup failed:', err.message);
  process.exitCode = 1;
});
