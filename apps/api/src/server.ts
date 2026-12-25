import { env } from './config/env.js';
import { createApp } from './app.js';
import { startKeepAlive } from './lib/keepAlive.js';
import { prisma } from './lib/prisma.js';
import { asSystem } from './lib/tenant.js';

const app = createApp();

// Open database connections now and keep them ready.
startKeepAlive();

// An older database would look empty to everyone, so stop instead of confusing people.
if (await asSystem(() => prisma.user.findFirst({ where: { businessId: { isSet: false } }, select: { id: true } }))) {
  console.error('This database is from before Khatavo had separate businesses. Back it up, then run: npm run db:add-businesses --workspace=@erp/api');
  process.exit(1);
}

const server = app.listen(env.PORT, () => {
  console.log(`ERP API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, closing server...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
