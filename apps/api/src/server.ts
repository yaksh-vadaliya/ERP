import { env } from './config/env.js';
import { createApp } from './app.js';
import { startKeepAlive } from './lib/keepAlive.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

// Open database connections now and keep them ready.
startKeepAlive();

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
