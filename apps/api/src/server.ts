import { createApp } from './app.js';
import { env } from './config/env.js';
import { redis } from './config/redis.js';
import { lifecycle } from './shared/lifecycle.js';
import { logger } from './shared/logger.js';
import { createDatabaseClient } from '@marketplace/database';


export const prisma = createDatabaseClient("postgresql://postgres:root@localhost:5432/marketplace?schema=public");

async function connectToRedis() {
  // Connect Redis before accepting requests
    const redisStatus = await redis.ping();
    logger.info(`Ping Redis: ${redisStatus}`);
}
connectToRedis().catch((error) => {
  logger.fatal({ error }, 'Failed to connect to Redis');
  process.exit(1);
});

async function connectToDatabase() {
  try {
    await prisma.$connect();
    logger.info('Connected to the database');
  } catch (error) {
    logger.fatal({ error }, 'Failed to connect to the database');
    process.exit(1);
  }
}
connectToDatabase().catch((error) => {
  logger.fatal({ error }, 'Failed to connect to the database');
  process.exit(1);
});

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'API listening');
});

function shutdown(signal: string, exitCode = 0): void {
  if (lifecycle.shuttingDown) return;
  lifecycle.shuttingDown = true;
  logger.info({ signal }, 'Shutting down');

  // Safety net: never hang forever.
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS).unref();

  // Stop accepting connections and let in-flight requests finish.
  server.close(async (err) => {
    if (err) {
      logger.error({ err }, 'Error while closing server');
      process.exit(1);
    }
    // TODO: close database, Redis and queue connections here when they exist.
    try {
      // Close Redis connection.
      if (redis.status === 'ready') {
        await redis.quit();
        logger.info('Redis connection closed');
      }

      logger.info('Shutdown complete');

      process.exit(exitCode);
    } catch (error) {
      logger.error({ error }, 'Error during resource shutdown');
      process.exit(1);
    }
  });
  server.closeIdleConnections();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  shutdown('uncaughtException', 1);
});
