// Collects the settings Vercel needs from apps/api/.env into .env.vercel, to paste into
// Vercel's Environment Variables page. The file is private: it is never committed.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const read = (path) =>
  Object.fromEntries(
    readFileSync(new URL(path, import.meta.url), 'utf8')
      .split('\n')
      .map((line) => line.match(/^([A-Z_]+)=(.*)$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.trim().replace(/^"(.*)"$/, '$1')])
  );
const local = read('../apps/api/.env');
const previous = existsSync(new URL('../.env.vercel', import.meta.url)) ? read('../.env.vercel') : {};

const keys = ['DATABASE_URL', 'MAIL_USER', 'MAIL_PASSWORD', 'FIREBASE_PROJECT_ID', 'FIREBASE_API_KEY'];
const missing = keys.filter((key) => !local[key]);
// The live site gets its own secret, kept the same if this runs again.
const lines = [`SESSION_SECRET=${previous.SESSION_SECRET ?? randomBytes(32).toString('hex')}`, ...keys.filter((key) => local[key]).map((key) => `${key}=${local[key]}`)];
writeFileSync(new URL('../.env.vercel', import.meta.url), lines.join('\n') + '\n', { mode: 0o600 });
console.log(`Wrote ${lines.length} settings to .env.vercel${missing.length ? `. Not set yet: ${missing.join(', ')}` : ''}`);
